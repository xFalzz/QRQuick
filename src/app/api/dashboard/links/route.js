import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

export async function GET(request) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json(
            { code: "DATABASE_UNAVAILABLE", message: "Database is temporarily offline." },
            { status: 503 },
        );
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json(
            { code: "UNAUTHORIZED", message: "Please sign in to access your dashboard." },
            { status: 401 },
        );
    }

    try {
        const prisma = getPrisma();
        const waitlistWhere = session.user.emailVerified
            ? { OR: [{ userId: session.user.id }, { email: session.user.email.toLowerCase() }] }
            : { userId: session.user.id };

        const [links, agg, activeLinksCount, protectedLinksCount, waitlistEntries] = await Promise.all([
            prisma.link.findMany({
                where: { userId: session.user.id },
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
                    createdAt: true,
                    updatedAt: true,
                },
                orderBy: { createdAt: "desc" },
                take: 100,
            }),
            prisma.link.aggregate({
                where: { userId: session.user.id },
                _count: { _all: true },
                _sum: { clicks: true },
            }),
            prisma.link.count({
                where: { userId: session.user.id, isActive: true },
            }),
            prisma.link.count({
                where: {
                    userId: session.user.id,
                    OR: [{ passwordHash: { not: null } }, { iosUrl: { not: null } }, { androidUrl: { not: null } }],
                },
            }),
            prisma.planWaitlist.findMany({
                where: waitlistWhere,
                select: {
                    id: true,
                    plan: true,
                    billingRegion: true,
                    createdAt: true,
                },
            }),
        ]);

        const safeLinks = links.map(({ passwordHash, ...rest }) => ({
            ...rest,
            hasPassword: Boolean(passwordHash),
        }));

        return NextResponse.json(
            {
                user: {
                    id: session.user.id,
                    name: session.user.name,
                    email: session.user.email,
                    plan: session.user.plan || "free",
                },
                stats: {
                    totalLinks: agg._count._all,
                    activeLinks: activeLinksCount,
                    totalClicks: agg._sum.clicks || 0,
                    protectedLinks: protectedLinksCount,
                },
                links: safeLinks,
                waitlist: waitlistEntries,
            },
            {
                status: 200,
                headers: { "Cache-Control": "private, no-store" },
            },
        );
    } catch (error) {
        console.error("Dashboard links fetch error:", error);
        return NextResponse.json(
            { code: "INTERNAL_ERROR", message: "Could not load your synced links." },
            { status: 500 },
        );
    }
}
