import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp, isJsonContentType, verifyTokenHash } from "@/lib/security";

const claimSchema = z.object({
    items: z
        .array(
            z.object({
                shortLink: z.string().min(3).max(64),
                editToken: z.string().min(10).max(128),
            }),
        )
        .min(1)
        .max(50),
});

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json(
            { code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." },
            { status: 415 },
        );
    }

    const ip = getClientIp(request.headers);
    const rate = await checkDistributedRateLimit(`dashboard:claim:${ip}`, { limit: 15, windowMs: 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many claim attempts. Wait a moment and try again." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Body must be JSON." }, { status: 400 });
    }

    const parsed = claimSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: "Provide valid shortLink and editToken pairs." },
            { status: 422 },
        );
    }

    try {
        const prisma = getPrisma();
        const uniqueSlugs = Array.from(new Set(parsed.data.items.map((i) => i.shortLink)));
        const candidates = await prisma.link.findMany({
            where: {
                shortLink: { in: uniqueSlugs },
                userId: null,
            },
            select: {
                id: true,
                shortLink: true,
                editTokenHash: true,
            },
        });

        const bySlug = new Map(candidates.map((c) => [c.shortLink, c]));
        const claimIdSet = new Set();
        const claimedSlugs = [];

        for (const item of parsed.data.items) {
            const match = bySlug.get(item.shortLink);
            if (match && !claimIdSet.has(match.id) && verifyTokenHash(item.editToken, match.editTokenHash)) {
                claimIdSet.add(match.id);
                claimedSlugs.push(match.shortLink);
            }
        }

        const claimIds = Array.from(claimIdSet);
        let claimedCount = 0;

        if (claimIds.length > 0) {
            // Revoke legacy localStorage editTokenHash upon claiming into account
            const updated = await prisma.link.updateMany({
                where: { id: { in: claimIds }, userId: null },
                data: { userId: session.user.id, editTokenHash: null },
            });
            claimedCount = updated.count;
        }

        return NextResponse.json(
            {
                ok: true,
                claimedCount,
                claimedSlugs,
                skippedCount: uniqueSlugs.length - claimedCount,
            },
            { status: 200, headers: { "Cache-Control": "no-store" } },
        );
    } catch (error) {
        console.error("Claim links error:", error);
        return NextResponse.json(
            { code: "INTERNAL_ERROR", message: "Unable to claim local links right now." },
            { status: 500 },
        );
    }
}
