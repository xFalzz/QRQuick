import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { captureServerError, recordMetric } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import {
    checkDistributedRateLimit,
    getClientIp,
    hashLinkPassword,
    isJsonContentType,
    verifyTokenHash,
} from "@/lib/security";
import { screenUrlSafety } from "@/lib/url-safety";
import { isValidShortCodeParam, validateTargetUrl } from "@/lib/url-validation";
import { resolveLinkPermissions, validateWorkspaceAndFolderAccess } from "@/lib/workspace-auth";

const updateLinkSchema = z
    .object({
        longLink: z.string().min(1).max(2048).optional(),
        iosUrl: z.string().trim().max(2048).nullable().optional(),
        androidUrl: z.string().trim().max(2048).nullable().optional(),
        maxClicks: z.coerce.number().int().min(1).max(1_000_000).nullable().optional(),
        password: z.string().min(4).max(72).nullable().optional(),
        label: z.string().trim().max(120).nullable().optional(),
        isActive: z.boolean().optional(),
        expiresAt: z.string().datetime().nullable().optional(),
        folderId: z.string().trim().max(64).nullable().optional(),
    })
    .strict();

async function canCallerManage(link, session, editToken) {
    if (session?.user?.id && (link.userId || link.workspaceId)) {
        const perms = await resolveLinkPermissions(link, session.user.id);
        return { isOwner: perms.isOwner, canManage: perms.canManage, canView: perms.canView };
    }
    if (link.userId || link.workspaceId) {
        return { isOwner: false, canManage: false, canView: false };
    }
    const hasValidToken = Boolean(editToken && link.editTokenHash && verifyTokenHash(editToken, link.editTokenHash));
    return { isOwner: false, canManage: hasValidToken, canView: hasValidToken };
}

function formatPublicLink(row, { isOwner = false, canManage = false } = {}) {
    const { passwordHash, userId: _userId, editTokenHash: _editTokenHash, ...rest } = row;
    const isRestricted = Boolean(
        passwordHash ||
            !rest.isActive ||
            (rest.expiresAt && rest.expiresAt <= new Date()) ||
            (rest.maxClicks !== null && rest.clicks >= rest.maxClicks),
    );
    const destinationRedacted = isRestricted && !canManage;

    return {
        ...rest,
        longLink: destinationRedacted ? null : rest.longLink,
        iosUrl: destinationRedacted ? null : rest.iosUrl,
        androidUrl: destinationRedacted ? null : rest.androidUrl,
        hasPassword: Boolean(passwordHash),
        destinationRedacted,
        isOwner,
        canManage,
    };
}

function aggregateCounts(items, key) {
    const map = new Map();
    for (const item of items) {
        const val = item[key] || "Unknown";
        map.set(val, (map.get(val) ?? 0) + 1);
    }
    return Array.from(map.entries())
        .map(([name, count]) => ({ name, count }))
        .toSorted((a, b) => b.count - a.count)
        .slice(0, 6);
}

function buildDailySeries(events, days = 14) {
    const counts = new Map();
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    for (let i = days - 1; i >= 0; i -= 1) {
        const d = new Date(today);
        d.setUTCDate(today.getUTCDate() - i);
        counts.set(d.toISOString().slice(0, 10), 0);
    }

    for (const ev of events) {
        const day = ev.scannedAt.toISOString().slice(0, 10);
        if (counts.has(day)) {
            counts.set(day, counts.get(day) + 1);
        }
    }

    return Array.from(counts.entries()).map(([date, scans]) => ({ date, scans }));
}

export async function GET(request, context) {
    const { id } = await context.params;
    if (!isValidShortCodeParam(id)) {
        return NextResponse.json(
            { code: "INVALID_CODE", message: "Invalid short code format." },
            { status: 400 },
        );
    }

    const ip = getClientIp(request.headers);
    const rate = await checkDistributedRateLimit(`links:get:${ip}`, { limit: 60, windowMs: 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many lookup requests. Please wait a moment." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    if (!isDatabaseConfigured()) {
        return NextResponse.json(
            { code: "DATABASE_UNAVAILABLE", message: "Tracking database is currently unavailable." },
            { status: 503 },
        );
    }

    try {
        const prisma = getPrisma();
        const session = await getServerSession(request.headers);
        const editToken = request.headers.get("x-edit-token");

        const link = await prisma.link.findUnique({
            where: { shortLink: id },
            select: {
                id: true,
                shortLink: true,
                longLink: true,
                iosUrl: true,
                androidUrl: true,
                maxClicks: true,
                passwordHash: true,
                editTokenHash: true,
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

        if (!link) {
            return NextResponse.json(
                { code: "NOT_FOUND", message: "No tracking data found for this short code." },
                { status: 404 },
            );
        }

        const { isOwner, canManage, canView } = await canCallerManage(link, session, editToken);
        const hideDetailedAnalytics = Boolean(link.passwordHash) && !canManage && !canView;

        let recentEvents = [];
        if (!hideDetailedAnalytics) {
            const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
            recentEvents = await prisma.scanEvent.findMany({
                where: {
                    linkId: link.id,
                    scannedAt: { gte: thirtyDaysAgo },
                },
                select: {
                    scannedAt: true,
                    country: true,
                    deviceType: true,
                    os: true,
                    browser: true,
                    visitorHash: true,
                },
                orderBy: { scannedAt: "desc" },
                take: 2500,
            });
        }

        const uniqueVisitors = new Set(recentEvents.map((e) => e.visitorHash).filter(Boolean)).size;

        return NextResponse.json(
            {
                link: formatPublicLink(link, { isOwner, canManage }),
                analytics: {
                    totalScans: link.clicks,
                    scansLast30Days: hideDetailedAnalytics ? 0 : recentEvents.length,
                    uniqueScans30Days: hideDetailedAnalytics ? 0 : uniqueVisitors,
                    daily: buildDailySeries(recentEvents, 14),
                    devices: hideDetailedAnalytics ? [] : aggregateCounts(recentEvents, "deviceType"),
                    browsers: hideDetailedAnalytics ? [] : aggregateCounts(recentEvents, "browser"),
                    countries: hideDetailedAnalytics ? [] : aggregateCounts(recentEvents, "country"),
                    analyticsRestricted: hideDetailedAnalytics,
                },
            },
            {
                status: 200,
                headers: { "Cache-Control": "private, no-store" },
            },
        );
    } catch (error) {
        captureServerError("api.links.get", error, { shortCode: id });
        return NextResponse.json(
            { code: "INTERNAL_ERROR", message: "Failed to load tracking statistics." },
            { status: 500 },
        );
    }
}

export async function PATCH(request, context) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json(
            { code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." },
            { status: 415 },
        );
    }

    const { id } = await context.params;
    if (!isValidShortCodeParam(id)) {
        return NextResponse.json(
            { code: "INVALID_CODE", message: "Invalid short code format." },
            { status: 400 },
        );
    }

    const ip = getClientIp(request.headers);
    const rate = await checkDistributedRateLimit(`links:mutate:${ip}`, { limit: 30, windowMs: 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many update requests. Please wait a moment." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    const editToken = request.headers.get("x-edit-token");
    const session = await getServerSession(request.headers);
    if (!editToken && !session?.user?.id) {
        return NextResponse.json(
            {
                code: "FORBIDDEN",
                message: "Sign in as the link owner or provide a valid edit token to modify this link.",
            },
            { status: 403 },
        );
    }

    if (!isDatabaseConfigured()) {
        return NextResponse.json(
            { code: "DATABASE_UNAVAILABLE", message: "Database is currently unavailable." },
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
        if (rawBody.folderId === "") rawBody.folderId = null;
        if (rawBody.maxClicks === "") rawBody.maxClicks = null;
    }

    const parsed = updateLinkSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid update fields." },
            { status: 422 },
        );
    }

    try {
        const prisma = getPrisma();
        const existing = await prisma.link.findUnique({
            where: { shortLink: id },
            select: { id: true, editTokenHash: true, userId: true, workspaceId: true },
        });

        if (!existing) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Short link not found." }, { status: 404 });
        }

        const { isOwner, canManage } = await canCallerManage(existing, session, editToken);
        if (!canManage) {
            return NextResponse.json(
                { code: "FORBIDDEN", message: "Invalid edit token or account permissions." },
                { status: 403 },
            );
        }

        const requestHost = request.headers.get("host")?.split(":")[0];
        const blockedHosts = requestHost ? [requestHost] : [];
        const updateData = {};

        if (parsed.data.longLink !== undefined) {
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
                return NextResponse.json({ code: safety.code || "UNSAFE_URL", message: safety.reason }, { status: 422 });
            }
            updateData.longLink = urlCheck.url;
        }

        if (parsed.data.iosUrl !== undefined) {
            if (parsed.data.iosUrl === null) {
                updateData.iosUrl = null;
            } else {
                const check = validateTargetUrl(parsed.data.iosUrl, { allowImplicitHttps: true, blockedHosts });
                if (!check.valid) {
                    return NextResponse.json({ code: "INVALID_IOS_URL", message: check.error }, { status: 422 });
                }
                const safety = await screenUrlSafety(check.url);
                if (!safety.safe) {
                    return NextResponse.json({ code: safety.code || "UNSAFE_URL", message: safety.reason }, { status: 422 });
                }
                updateData.iosUrl = check.url;
            }
        }

        if (parsed.data.androidUrl !== undefined) {
            if (parsed.data.androidUrl === null) {
                updateData.androidUrl = null;
            } else {
                const check = validateTargetUrl(parsed.data.androidUrl, { allowImplicitHttps: true, blockedHosts });
                if (!check.valid) {
                    return NextResponse.json({ code: "INVALID_ANDROID_URL", message: check.error }, { status: 422 });
                }
                const safety = await screenUrlSafety(check.url);
                if (!safety.safe) {
                    return NextResponse.json({ code: safety.code || "UNSAFE_URL", message: safety.reason }, { status: 422 });
                }
                updateData.androidUrl = check.url;
            }
        }

        if (parsed.data.folderId !== undefined) {
            if (parsed.data.folderId === null) {
                updateData.folderId = null;
            } else {
                const scopeCheck = await validateWorkspaceAndFolderAccess({
                    userId: session?.user?.id || null,
                    workspaceId: existing.workspaceId || null,
                    folderId: parsed.data.folderId,
                });
                if (!scopeCheck.ok) {
                    return NextResponse.json(
                        { code: "FORBIDDEN_SCOPE", message: scopeCheck.message },
                        { status: scopeCheck.status },
                    );
                }
                updateData.folderId = scopeCheck.folderId;
            }
        }

        if (parsed.data.maxClicks !== undefined) {
            updateData.maxClicks = parsed.data.maxClicks;
        }

        if (parsed.data.password !== undefined) {
            updateData.passwordHash = parsed.data.password ? await hashLinkPassword(parsed.data.password) : null;
        }

        if (parsed.data.label !== undefined) {
            updateData.label = parsed.data.label;
        }

        if (parsed.data.isActive !== undefined) {
            updateData.isActive = parsed.data.isActive;
        }

        if (parsed.data.expiresAt !== undefined) {
            if (parsed.data.expiresAt === null) {
                updateData.expiresAt = null;
            } else {
                const exp = new Date(parsed.data.expiresAt);
                if (Number.isNaN(exp.getTime()) || exp <= new Date()) {
                    return NextResponse.json(
                        { code: "INVALID_EXPIRY", message: "Expiration time must be in the future." },
                        { status: 422 },
                    );
                }
                updateData.expiresAt = exp;
            }
        }

        const updated = await prisma.link.update({
            where: { id: existing.id },
            data: updateData,
            select: {
                id: true,
                shortLink: true,
                longLink: true,
                iosUrl: true,
                androidUrl: true,
                maxClicks: true,
                passwordHash: true,
                editTokenHash: true,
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

        return NextResponse.json(formatPublicLink(updated, { isOwner, canManage: true }), {
            status: 200,
            headers: { "Cache-Control": "private, no-store" },
        });
    } catch (error) {
        captureServerError("api.links.patch", error, { shortCode: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to update short link." }, { status: 500 });
    }
}

export async function DELETE(request, context) {
    const { id } = await context.params;
    if (!isValidShortCodeParam(id)) {
        return NextResponse.json({ code: "INVALID_CODE", message: "Invalid short code format." }, { status: 400 });
    }

    const ip = getClientIp(request.headers);
    const rate = await checkDistributedRateLimit(`links:mutate:${ip}`, { limit: 30, windowMs: 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many delete requests. Please wait a moment." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    const editToken = request.headers.get("x-edit-token");
    const session = await getServerSession(request.headers);
    if (!editToken && !session?.user?.id) {
        return NextResponse.json(
            {
                code: "FORBIDDEN",
                message: "Sign in as the link owner or provide a valid edit token to delete this link.",
            },
            { status: 403 },
        );
    }

    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is unavailable." }, { status: 503 });
    }

    try {
        const prisma = getPrisma();
        const existing = await prisma.link.findUnique({
            where: { shortLink: id },
            select: { id: true, editTokenHash: true, userId: true, workspaceId: true },
        });

        if (!existing) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Short link not found." }, { status: 404 });
        }

        const { canManage } = await canCallerManage(existing, session, editToken);
        if (!canManage) {
            return NextResponse.json(
                { code: "FORBIDDEN", message: "Invalid edit token or account permissions." },
                { status: 403 },
            );
        }

        await prisma.link.delete({ where: { id: existing.id } });
        return NextResponse.json({ deleted: true, shortLink: id }, { status: 200 });
    } catch (error) {
        captureServerError("api.links.delete", error, { shortCode: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to delete short link." }, { status: 500 });
    }
}
