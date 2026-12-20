import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkRateLimit, getClientIp, verifyTokenHash } from "@/lib/security";
import { isValidShortCodeParam, validateTargetUrl } from "@/lib/url-validation";

const updateLinkSchema = z
    .object({
        longLink: z.string().min(1).max(2048).optional(),
        label: z.string().trim().max(120).nullable().optional(),
        isActive: z.boolean().optional(),
        expiresAt: z.string().datetime().nullable().optional(),
    })
    .strict();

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
    const rate = checkRateLimit(`links:get:${ip}`, { limit: 60, windowMs: 60_000 });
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
        const link = await prisma.link.findUnique({
            where: { shortLink: id },
            select: {
                id: true,
                shortLink: true,
                longLink: true,
                clicks: true,
                qrType: true,
                label: true,
                isActive: true,
                expiresAt: true,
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

        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const recentEvents = await prisma.scanEvent.findMany({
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
            take: 5000,
        });

        const uniqueVisitors = new Set(recentEvents.map((e) => e.visitorHash).filter(Boolean)).size;

        return NextResponse.json(
            {
                link,
                analytics: {
                    totalScans: link.clicks,
                    scansLast30Days: recentEvents.length,
                    uniqueScans30Days: uniqueVisitors,
                    daily: buildDailySeries(recentEvents, 14),
                    devices: aggregateCounts(recentEvents, "deviceType"),
                    browsers: aggregateCounts(recentEvents, "browser"),
                    countries: aggregateCounts(recentEvents, "country"),
                },
            },
            { status: 200 },
        );
    } catch (error) {
        console.error("Error fetching link analytics:", error);
        return NextResponse.json(
            { code: "INTERNAL_ERROR", message: "Failed to load tracking statistics." },
            { status: 500 },
        );
    }
}

export async function PATCH(request, context) {
    const { id } = await context.params;
    if (!isValidShortCodeParam(id)) {
        return NextResponse.json(
            { code: "INVALID_CODE", message: "Invalid short code format." },
            { status: 400 },
        );
    }

    const editToken = request.headers.get("x-edit-token");
    if (!editToken) {
        return NextResponse.json(
            { code: "FORBIDDEN", message: "A valid edit token is required to modify this link." },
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
            select: { id: true, editTokenHash: true },
        });

        if (!existing) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Short link not found." }, { status: 404 });
        }

        if (!verifyTokenHash(editToken, existing.editTokenHash)) {
            return NextResponse.json({ code: "FORBIDDEN", message: "Invalid edit token." }, { status: 403 });
        }

        const updateData = {};

        if (parsed.data.longLink !== undefined) {
            const requestHost = request.headers.get("host")?.split(":")[0];
            const urlCheck = validateTargetUrl(parsed.data.longLink, {
                allowImplicitHttps: true,
                blockedHosts: requestHost ? [requestHost] : [],
            });
            if (!urlCheck.valid) {
                return NextResponse.json({ code: "INVALID_URL", message: urlCheck.error }, { status: 422 });
            }
            updateData.longLink = urlCheck.url;
        }

        if (parsed.data.label !== undefined) {
            updateData.label = parsed.data.label;
        }

        if (parsed.data.isActive !== undefined) {
            updateData.isActive = parsed.data.isActive;
        }

        if (parsed.data.expiresAt !== undefined) {
            updateData.expiresAt = parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null;
        }

        const updated = await prisma.link.update({
            where: { id: existing.id },
            data: updateData,
            select: {
                id: true,
                shortLink: true,
                longLink: true,
                clicks: true,
                qrType: true,
                label: true,
                isActive: true,
                expiresAt: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        return NextResponse.json(updated, { status: 200 });
    } catch (error) {
        console.error("Error updating link:", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to update short link." }, { status: 500 });
    }
}

export async function DELETE(request, context) {
    const { id } = await context.params;
    if (!isValidShortCodeParam(id)) {
        return NextResponse.json({ code: "INVALID_CODE", message: "Invalid short code format." }, { status: 400 });
    }

    const editToken = request.headers.get("x-edit-token");
    if (!editToken) {
        return NextResponse.json(
            { code: "FORBIDDEN", message: "A valid edit token is required to delete this link." },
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
            select: { id: true, editTokenHash: true },
        });

        if (!existing) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Short link not found." }, { status: 404 });
        }

        if (!verifyTokenHash(editToken, existing.editTokenHash)) {
            return NextResponse.json({ code: "FORBIDDEN", message: "Invalid edit token." }, { status: 403 });
        }

        await prisma.link.delete({ where: { id: existing.id } });
        return NextResponse.json({ deleted: true, shortLink: id }, { status: 200 });
    } catch (error) {
        console.error("Error deleting link:", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to delete short link." }, { status: 500 });
    }
}
