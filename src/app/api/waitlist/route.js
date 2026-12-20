import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp, isJsonContentType } from "@/lib/security";

const waitlistSchema = z.object({
    email: z.string().trim().email("Enter a valid email address.").max(255),
    name: z.string().trim().max(120).optional().nullable(),
    plan: z.enum(["pro", "business"]),
    billingRegion: z.enum(["global_usd", "indonesia_idr"]).optional().default("global_usd"),
    useCase: z.string().trim().max(300).optional().nullable(),
});

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json(
            { code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." },
            { status: 415 },
        );
    }

    const ip = getClientIp(request.headers);
    const rate = await checkDistributedRateLimit(`waitlist:post:${ip}`, { limit: 10, windowMs: 10 * 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many waitlist requests. Please try again later." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    if (!isDatabaseConfigured()) {
        return NextResponse.json(
            { code: "DATABASE_UNAVAILABLE", message: "Waitlist database is temporarily unavailable." },
            { status: 503 },
        );
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Request body must be JSON." }, { status: 400 });
    }

    const parsed = waitlistSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid waitlist submission." },
            { status: 422 },
        );
    }

    try {
        const prisma = getPrisma();
        const session = await getServerSession(request.headers);
        const normalizedEmail = parsed.data.email.toLowerCase();
        const isMatchingAccount = Boolean(
            session?.user?.id && session.user.email?.toLowerCase() === normalizedEmail,
        );

        const existing = await prisma.planWaitlist.findUnique({
            where: {
                email_plan: {
                    email: normalizedEmail,
                    plan: parsed.data.plan,
                },
            },
            select: {
                id: true,
                plan: true,
                billingRegion: true,
                userId: true,
                createdAt: true,
            },
        });

        // Prevent unauthenticated callers from overwriting someone else's waitlist metadata
        if (existing) {
            if (isMatchingAccount && (existing.userId === null || existing.userId === session.user.id)) {
                const updated = await prisma.planWaitlist.update({
                    where: { id: existing.id },
                    data: {
                        name: parsed.data.name || session.user.name || undefined,
                        billingRegion: parsed.data.billingRegion,
                        useCase: parsed.data.useCase || undefined,
                        userId: session.user.id,
                    },
                    select: { id: true, plan: true, billingRegion: true, createdAt: true },
                });
                return NextResponse.json(
                    {
                        ok: true,
                        paymentAvailable: false,
                        entry: updated,
                        message:
                            "Your early-access preference has been updated. Online payment checkout is not yet available.",
                    },
                    { status: 200 },
                );
            }

            return NextResponse.json(
                {
                    ok: true,
                    paymentAvailable: false,
                    entry: {
                        id: existing.id,
                        plan: existing.plan,
                        billingRegion: existing.billingRegion,
                        createdAt: existing.createdAt,
                    },
                    message:
                        "This email is already on the early-access list. Online payment checkout is not yet available.",
                },
                { status: 200 },
            );
        }

        const entry = await prisma.planWaitlist.create({
            data: {
                email: normalizedEmail,
                name: parsed.data.name || (isMatchingAccount ? session.user.name : null) || null,
                plan: parsed.data.plan,
                billingRegion: parsed.data.billingRegion,
                useCase: parsed.data.useCase || null,
                userId: isMatchingAccount ? session.user.id : null,
            },
            select: {
                id: true,
                plan: true,
                billingRegion: true,
                createdAt: true,
            },
        });

        return NextResponse.json(
            {
                ok: true,
                paymentAvailable: false,
                entry,
                message:
                    "You are on the early-access list. Online payment checkout is not yet available and we will notify you as soon as billing launches.",
            },
            { status: 201 },
        );
    } catch (error) {
        console.error("Waitlist error:", error);
        return NextResponse.json(
            { code: "INTERNAL_ERROR", message: "Could not save your early-access request right now." },
            { status: 500 },
        );
    }
}
