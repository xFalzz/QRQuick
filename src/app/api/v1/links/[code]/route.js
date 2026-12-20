import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateApiKey, hasRequiredScopes } from "@/lib/api-keys";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma } from "@/lib/prisma";
import { isJsonContentType } from "@/lib/security";
import { screenUrlSafety } from "@/lib/url-safety";
import { getCanonicalBaseUrl, isValidShortCodeParam, validateTargetUrl } from "@/lib/url-validation";

const v1PatchSchema = z
    .object({
        longLink: z.string().min(1).max(2048).optional(),
        label: z.string().trim().max(120).nullable().optional(),
        isActive: z.boolean().optional(),
        maxClicks: z.coerce.number().int().min(1).max(1_000_000).nullable().optional(),
        expiresAt: z.string().datetime().nullable().optional(),
    })
    .strict();

function canKeyAccessLink(auth, link) {
    if (auth.workspaceId) {
        return link.workspaceId === auth.workspaceId;
    }
    return link.userId === auth.userId;
}

export async function GET(request, context) {
    const auth = await authenticateApiKey(request.headers, []);
    if (!auth.ok) {
        return NextResponse.json({ code: auth.code, message: auth.message }, { status: auth.status });
    }
    if (!hasRequiredScopes(auth.scopes, ["links:read"]) && !hasRequiredScopes(auth.scopes, ["stats:read"])) {
        return NextResponse.json(
            { code: "INSUFFICIENT_SCOPE", message: "Requires links:read or stats:read scope." },
            { status: 403 },
        );
    }

    const { code } = await context.params;
    if (!isValidShortCodeParam(code)) {
        return NextResponse.json({ code: "INVALID_CODE", message: "Invalid short code format." }, { status: 400 });
    }

    try {
        const prisma = getPrisma();
        const link = await prisma.link.findUnique({
            where: { shortLink: code },
            select: {
                id: true,
                shortLink: true,
                longLink: true,
                iosUrl: true,
                androidUrl: true,
                label: true,
                qrType: true,
                clicks: true,
                maxClicks: true,
                isActive: true,
                expiresAt: true,
                passwordHash: true,
                userId: true,
                workspaceId: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        if (!link || !canKeyAccessLink(auth, link)) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Short link not found in this key's scope." }, { status: 404 });
        }

        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const events = await prisma.scanEvent.findMany({
            where: { linkId: link.id, scannedAt: { gte: thirtyDaysAgo } },
            select: { scannedAt: true, country: true, deviceType: true, browser: true, visitorHash: true },
            take: 2500,
        });

        const uniqueVisitors = new Set(events.map((e) => e.visitorHash).filter(Boolean)).size;
        const { passwordHash, userId: _u, ...publicLink } = link;

        return NextResponse.json(
            {
                link: {
                    ...publicLink,
                    shortUrl: `${getCanonicalBaseUrl()}/${link.shortLink}`,
                    hasPassword: Boolean(passwordHash),
                },
                analytics: {
                    totalScans: link.clicks,
                    scansLast30Days: events.length,
                    uniqueScans30Days: uniqueVisitors,
                },
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.v1.links.code.get", error, { code });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to fetch link." }, { status: 500 });
    }
}

export async function PATCH(request, context) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json({ code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." }, { status: 415 });
    }

    const auth = await authenticateApiKey(request.headers, ["links:write"]);
    if (!auth.ok) {
        return NextResponse.json({ code: auth.code, message: auth.message }, { status: auth.status });
    }

    const { code } = await context.params;
    if (!isValidShortCodeParam(code)) {
        return NextResponse.json({ code: "INVALID_CODE", message: "Invalid short code format." }, { status: 400 });
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Body must be JSON." }, { status: 400 });
    }

    const parsed = v1PatchSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid update payload." },
            { status: 422 },
        );
    }

    try {
        const prisma = getPrisma();
        const existing = await prisma.link.findUnique({
            where: { shortLink: code },
            select: { id: true, userId: true, workspaceId: true },
        });
        if (!existing || !canKeyAccessLink(auth, existing)) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Short link not found in this key's scope." }, { status: 404 });
        }

        const data = {};
        if (parsed.data.longLink !== undefined) {
            const urlCheck = validateTargetUrl(parsed.data.longLink, { allowImplicitHttps: true });
            if (!urlCheck.valid) return NextResponse.json({ code: "INVALID_URL", message: urlCheck.error }, { status: 422 });
            const safety = await screenUrlSafety(urlCheck.url);
            if (!safety.safe) return NextResponse.json({ code: safety.code || "UNSAFE_URL", message: safety.reason }, { status: 422 });
            data.longLink = urlCheck.url;
        }
        if (parsed.data.label !== undefined) data.label = parsed.data.label;
        if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
        if (parsed.data.maxClicks !== undefined) data.maxClicks = parsed.data.maxClicks;
        if (parsed.data.expiresAt !== undefined) {
            if (parsed.data.expiresAt === null) {
                data.expiresAt = null;
            } else {
                const exp = new Date(parsed.data.expiresAt);
                if (Number.isNaN(exp.getTime()) || exp <= new Date()) {
                    return NextResponse.json({ code: "INVALID_EXPIRY", message: "expiresAt must be in the future." }, { status: 422 });
                }
                data.expiresAt = exp;
            }
        }

        const updated = await prisma.link.update({
            where: { id: existing.id },
            data,
            select: {
                id: true,
                shortLink: true,
                longLink: true,
                label: true,
                isActive: true,
                maxClicks: true,
                expiresAt: true,
                updatedAt: true,
            },
        });

        return NextResponse.json(
            { ...updated, shortUrl: `${getCanonicalBaseUrl()}/${updated.shortLink}` },
            { status: 200 },
        );
    } catch (error) {
        captureServerError("api.v1.links.code.patch", error, { code });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to update link." }, { status: 500 });
    }
}

export async function DELETE(request, context) {
    const auth = await authenticateApiKey(request.headers, ["links:write"]);
    if (!auth.ok) {
        return NextResponse.json({ code: auth.code, message: auth.message }, { status: auth.status });
    }

    const { code } = await context.params;
    if (!isValidShortCodeParam(code)) {
        return NextResponse.json({ code: "INVALID_CODE", message: "Invalid short code format." }, { status: 400 });
    }

    try {
        const prisma = getPrisma();
        const existing = await prisma.link.findUnique({
            where: { shortLink: code },
            select: { id: true, userId: true, workspaceId: true },
        });
        if (!existing || !canKeyAccessLink(auth, existing)) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Short link not found in this key's scope." }, { status: 404 });
        }

        await prisma.link.delete({ where: { id: existing.id } });
        return NextResponse.json({ deleted: true, shortLink: code }, { status: 200 });
    } catch (error) {
        captureServerError("api.v1.links.code.delete", error, { code });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to delete link." }, { status: 500 });
    }
}
