import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateApiKey } from "@/lib/api-keys";
import { captureServerError, recordMetric } from "@/lib/monitoring";
import { getPrisma } from "@/lib/prisma";
import { generateShortCode, hashLinkPassword, isJsonContentType } from "@/lib/security";
import { screenUrlSafety } from "@/lib/url-safety";
import { getCanonicalBaseUrl, validateCustomSlug, validateTargetUrl } from "@/lib/url-validation";

const v1CreateSchema = z.object({
    longLink: z.string().min(1).max(2048),
    customSlug: z.string().max(40).optional().nullable(),
    label: z.string().trim().max(120).optional().nullable(),
    qrType: z.enum(["url", "pdf", "gdocs", "gdrive", "image", "apps", "shortener"]).optional().default("shortener"),
    iosUrl: z.string().trim().max(2048).optional().nullable(),
    androidUrl: z.string().trim().max(2048).optional().nullable(),
    maxClicks: z.coerce.number().int().min(1).max(1_000_000).optional().nullable(),
    expiresAt: z.string().datetime().optional().nullable(),
    password: z.string().min(4).max(72).optional().nullable(),
});

export async function GET(request) {
    const auth = await authenticateApiKey(request.headers, ["links:read"]);
    if (!auth.ok) {
        return NextResponse.json(
            { code: auth.code, message: auth.message },
            {
                status: auth.status,
                headers: auth.retryAfterSec ? { "Retry-After": String(auth.retryAfterSec) } : undefined,
            },
        );
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 25)));
    const cursor = searchParams.get("cursor") || undefined;
    const search = (searchParams.get("q") || "").trim();

    const baseWhere = auth.workspaceId ? { workspaceId: auth.workspaceId } : { userId: auth.userId };
    const where = search
        ? {
              ...baseWhere,
              OR: [
                  { shortLink: { contains: search, mode: "insensitive" } },
                  { label: { contains: search, mode: "insensitive" } },
                  { longLink: { contains: search, mode: "insensitive" } },
              ],
          }
        : baseWhere;

    try {
        const prisma = getPrisma();
        const rows = await prisma.link.findMany({
            where,
            take: limit + 1,
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                shortLink: true,
                longLink: true,
                label: true,
                qrType: true,
                clicks: true,
                maxClicks: true,
                isActive: true,
                expiresAt: true,
                iosUrl: true,
                androidUrl: true,
                passwordHash: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        const hasMore = rows.length > limit;
        const page = hasMore ? rows.slice(0, limit) : rows;
        const nextCursor = hasMore ? page[page.length - 1]?.id || null : null;
        const baseUrl = getCanonicalBaseUrl();

        return NextResponse.json(
            {
                items: page.map(({ passwordHash, ...rest }) => ({
                    ...rest,
                    shortUrl: `${baseUrl}/${rest.shortLink}`,
                    hasPassword: Boolean(passwordHash),
                })),
                hasMore,
                nextCursor,
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.v1.links.get", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to list links." }, { status: 500 });
    }
}

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json({ code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." }, { status: 415 });
    }

    const auth = await authenticateApiKey(request.headers, ["links:write"]);
    if (!auth.ok) {
        return NextResponse.json(
            { code: auth.code, message: auth.message },
            {
                status: auth.status,
                headers: auth.retryAfterSec ? { "Retry-After": String(auth.retryAfterSec) } : undefined,
            },
        );
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Request body must be valid JSON." }, { status: 400 });
    }

    const parsed = v1CreateSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid payload." },
            { status: 422 },
        );
    }

    const requestHost = request.headers.get("host")?.split(":")[0];
    const blockedHosts = requestHost ? [requestHost] : [];
    const urlCheck = validateTargetUrl(parsed.data.longLink, { allowImplicitHttps: true, blockedHosts });
    if (!urlCheck.valid) {
        return NextResponse.json({ code: "INVALID_URL", message: urlCheck.error }, { status: 422 });
    }

    const safety = await screenUrlSafety(urlCheck.url);
    if (!safety.safe) {
        recordMetric("qrquick.safety.blocked", 1, { category: safety.category || "phishing" });
        return NextResponse.json({ code: safety.code || "UNSAFE_URL", message: safety.reason }, { status: 422 });
    }

    let iosUrl = null;
    if (parsed.data.iosUrl) {
        const c = validateTargetUrl(parsed.data.iosUrl, { allowImplicitHttps: true, blockedHosts });
        if (!c.valid) return NextResponse.json({ code: "INVALID_IOS_URL", message: c.error }, { status: 422 });
        const s = await screenUrlSafety(c.url);
        if (!s.safe) return NextResponse.json({ code: s.code || "UNSAFE_URL", message: s.reason }, { status: 422 });
        iosUrl = c.url;
    }

    let androidUrl = null;
    if (parsed.data.androidUrl) {
        const c = validateTargetUrl(parsed.data.androidUrl, { allowImplicitHttps: true, blockedHosts });
        if (!c.valid) return NextResponse.json({ code: "INVALID_ANDROID_URL", message: c.error }, { status: 422 });
        const s = await screenUrlSafety(c.url);
        if (!s.safe) return NextResponse.json({ code: s.code || "UNSAFE_URL", message: s.reason }, { status: 422 });
        androidUrl = c.url;
    }

    const slugCheck = validateCustomSlug(parsed.data.customSlug);
    if (!slugCheck.valid) {
        return NextResponse.json({ code: "INVALID_SLUG", message: slugCheck.error }, { status: 422 });
    }

    let expiresAt = null;
    if (parsed.data.expiresAt) {
        expiresAt = new Date(parsed.data.expiresAt);
        if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
            return NextResponse.json({ code: "INVALID_EXPIRY", message: "expiresAt must be in the future." }, { status: 422 });
        }
    }

    const prisma = getPrisma();
    const passwordHash = parsed.data.password ? await hashLinkPassword(parsed.data.password) : null;
    const baseUrl = getCanonicalBaseUrl();

    for (let attempt = 0; attempt < (slugCheck.slug ? 1 : 5); attempt += 1) {
        const shortLink = slugCheck.slug || generateShortCode(8);
        try {
            const created = await prisma.link.create({
                data: {
                    shortLink,
                    longLink: urlCheck.url,
                    iosUrl,
                    androidUrl,
                    label: parsed.data.label || null,
                    qrType: parsed.data.qrType,
                    maxClicks: parsed.data.maxClicks ?? null,
                    expiresAt,
                    passwordHash,
                    userId: auth.userId,
                    workspaceId: auth.workspaceId || null,
                    isActive: true,
                },
                select: {
                    id: true,
                    shortLink: true,
                    longLink: true,
                    label: true,
                    qrType: true,
                    clicks: true,
                    maxClicks: true,
                    isActive: true,
                    expiresAt: true,
                    createdAt: true,
                },
            });

            recordMetric("qrquick.links.created", 1, { outcome: "success", source: "api_v1" });
            return NextResponse.json(
                {
                    ...created,
                    shortUrl: `${baseUrl}/${created.shortLink}`,
                    hasPassword: Boolean(passwordHash),
                },
                { status: 201, headers: { "Cache-Control": "private, no-store" } },
            );
        } catch (error) {
            if (error?.code === "P2002") {
                if (slugCheck.slug) {
                    return NextResponse.json(
                        { code: "SLUG_TAKEN", message: `Alias "${slugCheck.slug}" is already taken.` },
                        { status: 409 },
                    );
                }
                continue;
            }
            captureServerError("api.v1.links.post", error);
            return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to create short link." }, { status: 500 });
        }
    }

    return NextResponse.json({ code: "SLUG_GENERATION_FAILED", message: "Could not allocate short code." }, { status: 503 });
}
