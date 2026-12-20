import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp, hashDailyVisitor, isJsonContentType } from "@/lib/security";

const reportSchema = z.object({
    shortLink: z.string().trim().max(64).optional().nullable(),
    targetUrl: z.string().trim().min(4, "Please provide the suspicious short link or URL.").max(2048),
    reason: z.enum(["phishing", "malware", "spam", "impersonation", "other"]),
    details: z.string().trim().max(1000).optional().nullable(),
});

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json(
            { code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." },
            { status: 415 },
        );
    }

    const ip = getClientIp(request.headers);
    const rate = await checkDistributedRateLimit(`report:post:${ip}`, { limit: 5, windowMs: 10 * 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many reports submitted recently. Please try again later." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    if (!isDatabaseConfigured()) {
        return NextResponse.json(
            { code: "DATABASE_UNAVAILABLE", message: "Abuse report database is temporarily offline." },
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

    const parsed = reportSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            {
                code: "VALIDATION_ERROR",
                message: parsed.error.issues[0]?.message || "Please complete the required fields.",
            },
            { status: 422 },
        );
    }

    try {
        const prisma = getPrisma();
        const created = await prisma.abuseReport.create({
            data: {
                shortLink: parsed.data.shortLink || null,
                targetUrl: parsed.data.targetUrl,
                reason: parsed.data.reason,
                details: parsed.data.details || null,
                reporterIpHash: hashDailyVisitor(ip, "abuse-report"),
                status: "open",
            },
            select: {
                id: true,
                status: true,
                createdAt: true,
            },
        });

        return NextResponse.json(
            {
                ok: true,
                reportId: created.id,
                status: created.status,
                createdAt: created.createdAt,
            },
            { status: 201 },
        );
    } catch (error) {
        console.error("Failed to store abuse report:", error);
        return NextResponse.json(
            { code: "INTERNAL_ERROR", message: "Could not save your report right now. Please try again." },
            { status: 500 },
        );
    }
}
