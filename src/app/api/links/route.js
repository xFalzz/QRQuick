import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { captureServerError, recordMetric } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import {
    checkDistributedRateLimit,
    generateEditToken,
    generateShortCode,
    getClientIp,
    hashLinkPassword,
    hashToken,
    isJsonContentType,
} from "@/lib/security";
import { screenUrlSafety } from "@/lib/url-safety";
import { validateCustomSlug, validateTargetUrl } from "@/lib/url-validation";
import { validateWorkspaceAndFolderAccess } from "@/lib/workspace-auth";

const createLinkSchema = z.object({
    longLink: z.string().min(1, "URL is required").max(2048, "URL is too long"),
    customSlug: z.string().max(40).optional().nullable(),
    qrType: z
        .enum(["url", "pdf", "gdocs", "gdrive", "image", "apps", "shortener"])
        .optional()
        .default("url"),
    label: z.string().trim().max(120).optional().nullable(),
    expiresAt: z.string().datetime().optional().nullable(),
    iosUrl: z.string().trim().max(2048).optional().nullable(),
    androidUrl: z.string().trim().max(2048).optional().nullable(),
    maxClicks: z.coerce.number().int().min(1).max(1_000_000).optional().nullable(),
    password: z.string().min(4, "Password must be at least 4 characters").max(72).optional().nullable(),
    workspaceId: z.string().trim().max(64).optional().nullable(),
    folderId: z.string().trim().max(64).optional().nullable(),
});

function formatPublicLink(row) {
    const { passwordHash, userId: _userId, ...rest } = row;
    return {
        ...rest,
        hasPassword: Boolean(passwordHash),
    };
}

export async function GET() {
    return NextResponse.json(
        {
            code: "METHOD_NOT_ALLOWED",
            message:
                "Public listing of all links is disabled for privacy. Look up a specific link via GET /api/links/{shortCode}, or use GET /api/v1/links with an API key.",
        },
        { status: 405, headers: { Allow: "POST" } },
    );
}

export async function POST(request) {
    const startedAt = performance.now();

    if (!isJsonContentType(request.headers)) {
        return NextResponse.json(
            { code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." },
            { status: 415 },
        );
    }

    const ip = getClientIp(request.headers);
    const rate = await checkDistributedRateLimit(`links:post:${ip}`, { limit: 25, windowMs: 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many links created. Please wait a moment and try again." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    if (!isDatabaseConfigured()) {
        return NextResponse.json(
            {
                code: "DATABASE_UNAVAILABLE",
                message: "Dynamic link database is not configured. You can still generate permanent static QR codes.",
            },
            { status: 503 },
        );
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json(
            { code: "INVALID_JSON", message: "Request body must be valid JSON." },
            { status: 400 },
        );
    }

    if (rawBody && typeof rawBody === "object") {
        if (rawBody.password === "") rawBody.password = null;
        if (rawBody.iosUrl === "") rawBody.iosUrl = null;
        if (rawBody.androidUrl === "") rawBody.androidUrl = null;
        if (rawBody.expiresAt === "") rawBody.expiresAt = null;
        if (rawBody.label === "") rawBody.label = null;
        if (rawBody.workspaceId === "") rawBody.workspaceId = null;
        if (rawBody.folderId === "") rawBody.folderId = null;
        if (rawBody.maxClicks === "" || rawBody.maxClicks === undefined) rawBody.maxClicks = null;
    }

    const parsed = createLinkSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            {
                code: "VALIDATION_ERROR",
                message: parsed.error.issues[0]?.message || "Invalid request payload.",
            },
            { status: 422 },
        );
    }

    const requestHost = request.headers.get("host")?.split(":")[0];
    const blockedHosts = requestHost ? [requestHost] : [];
    const urlCheck = validateTargetUrl(parsed.data.longLink, {
        allowImplicitHttps: true,
        blockedHosts,
    });
    if (!urlCheck.valid) {
        return NextResponse.json({ code: "INVALID_URL", message: urlCheck.error }, { status: 422 });
    }

    const safety = await screenUrlSafety(urlCheck.url);
    if (!safety.safe) {
        recordMetric("qrquick.safety.blocked", 1, { category: safety.category || "phishing" });
        return NextResponse.json(
            { code: safety.code || "UNSAFE_URL", message: safety.reason },
            { status: 422 },
        );
    }

    let normalizedIosUrl = null;
    if (parsed.data.iosUrl) {
        const check = validateTargetUrl(parsed.data.iosUrl, { allowImplicitHttps: true, blockedHosts });
        if (!check.valid) {
            return NextResponse.json(
                { code: "INVALID_IOS_URL", message: `iOS target URL: ${check.error}` },
                { status: 422 },
            );
        }
        const iosSafety = await screenUrlSafety(check.url);
        if (!iosSafety.safe) {
            recordMetric("qrquick.safety.blocked", 1, { category: iosSafety.category || "phishing" });
            return NextResponse.json(
                { code: iosSafety.code || "UNSAFE_URL", message: `iOS target URL: ${iosSafety.reason}` },
                { status: 422 },
            );
        }
        normalizedIosUrl = check.url;
    }

    let normalizedAndroidUrl = null;
    if (parsed.data.androidUrl) {
        const check = validateTargetUrl(parsed.data.androidUrl, { allowImplicitHttps: true, blockedHosts });
        if (!check.valid) {
            return NextResponse.json(
                { code: "INVALID_ANDROID_URL", message: `Android target URL: ${check.error}` },
                { status: 422 },
            );
        }
        const androidSafety = await screenUrlSafety(check.url);
        if (!androidSafety.safe) {
            recordMetric("qrquick.safety.blocked", 1, { category: androidSafety.category || "phishing" });
            return NextResponse.json(
                { code: androidSafety.code || "UNSAFE_URL", message: `Android target URL: ${androidSafety.reason}` },
                { status: 422 },
            );
        }
        normalizedAndroidUrl = check.url;
    }

    const slugCheck = validateCustomSlug(parsed.data.customSlug);
    if (!slugCheck.valid) {
        return NextResponse.json({ code: "INVALID_SLUG", message: slugCheck.error }, { status: 422 });
    }

    let expiresDate = null;
    if (parsed.data.expiresAt) {
        expiresDate = new Date(parsed.data.expiresAt);
        if (Number.isNaN(expiresDate.getTime()) || expiresDate <= new Date()) {
            return NextResponse.json(
                { code: "INVALID_EXPIRY", message: "Expiration time must be in the future." },
                { status: 422 },
            );
        }
    }

    const prisma = getPrisma();
    const session = await getServerSession(request.headers);
    const ownerUserId = session?.user?.id || null;

    const scopeCheck = await validateWorkspaceAndFolderAccess({
        userId: ownerUserId,
        workspaceId: parsed.data.workspaceId || null,
        folderId: parsed.data.folderId || null,
    });
    if (!scopeCheck.ok) {
        return NextResponse.json(
            { code: "FORBIDDEN_SCOPE", message: scopeCheck.message },
            { status: scopeCheck.status },
        );
    }

    // Cloud-owned links are governed strictly by account session (no permanent localStorage editToken backdoor)
    const editToken = ownerUserId ? null : generateEditToken();
    const editTokenHash = editToken ? hashToken(editToken) : null;
    const passwordHash = parsed.data.password ? await hashLinkPassword(parsed.data.password) : null;
    const maxAttempts = slugCheck.slug ? 1 : 5;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        const shortLink = slugCheck.slug || generateShortCode(8);
        try {
            const created = await prisma.link.create({
                data: {
                    shortLink,
                    longLink: urlCheck.url,
                    iosUrl: normalizedIosUrl,
                    androidUrl: normalizedAndroidUrl,
                    maxClicks: parsed.data.maxClicks ?? null,
                    passwordHash,
                    clicks: 0,
                    qrType: parsed.data.qrType,
                    label: parsed.data.label || null,
                    editTokenHash,
                    isActive: true,
                    expiresAt: expiresDate,
                    userId: ownerUserId,
                    workspaceId: scopeCheck.workspaceId,
                    folderId: scopeCheck.folderId,
                },
                select: {
                    id: true,
                    shortLink: true,
                    longLink: true,
                    iosUrl: true,
                    androidUrl: true,
                    maxClicks: true,
                    passwordHash: true,
                    clicks: true,
                    qrType: true,
                    label: true,
                    isActive: true,
                    expiresAt: true,
                    userId: true,
                    workspaceId: true,
                    folderId: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            recordMetric("qrquick.links.created", 1, {
                outcome: "success",
                source: ownerUserId ? "account" : "guest",
            });
            recordMetric("qrquick.links.duration_ms", Math.round(performance.now() - startedAt));

            return NextResponse.json(
                {
                    ...formatPublicLink(created),
                    isOwner: Boolean(ownerUserId),
                    editToken,
                },
                {
                    status: 201,
                    headers: { "Cache-Control": "no-store" },
                },
            );
        } catch (error) {
            if (error?.code === "P2002") {
                if (slugCheck.slug) {
                    return NextResponse.json(
                        { code: "SLUG_TAKEN", message: `The alias "${slugCheck.slug}" is already taken.` },
                        { status: 409 },
                    );
                }
                continue;
            }
            captureServerError("api.links.post", error);
            recordMetric("qrquick.links.created", 1, { outcome: "error" });
            return NextResponse.json(
                {
                    code: "INTERNAL_ERROR",
                    message: "Unable to create dynamic link right now. Try static mode instead.",
                },
                { status: 500 },
            );
        }
    }

    return NextResponse.json(
        { code: "SLUG_GENERATION_FAILED", message: "Could not allocate a unique short code. Please retry." },
        { status: 503 },
    );
}
