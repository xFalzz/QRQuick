import { NextResponse } from "next/server";
import { getServerSession, isAdminUser, isEmailDeliveryConfigured } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { canViewWorkspace, getUserWorkspaceRole } from "@/lib/workspace-auth";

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

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") || null;
    const folderId = searchParams.get("folderId") || null;

    let activeWorkspaceRole = null;
    if (workspaceId) {
        activeWorkspaceRole = await getUserWorkspaceRole(session.user.id, workspaceId);
        if (!canViewWorkspace(activeWorkspaceRole)) {
            return NextResponse.json(
                { code: "FORBIDDEN", message: "You do not have access to this workspace." },
                { status: 403 },
            );
        }
    }

    try {
        const prisma = getPrisma();
        const scopeWhere = workspaceId ? { workspaceId } : { userId: session.user.id, workspaceId: null };
        const linksWhere = folderId ? { ...scopeWhere, folderId } : scopeWhere;

        const waitlistWhere = session.user.emailVerified
            ? { OR: [{ userId: session.user.id }, { email: session.user.email.toLowerCase() }] }
            : { userId: session.user.id };

        const [
            links,
            agg,
            activeLinksCount,
            protectedLinksCount,
            waitlistEntries,
            memberships,
            folders,
            apiKeys,
            bioPages,
        ] = await Promise.all([
            prisma.link.findMany({
                where: linksWhere,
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
                    workspaceId: true,
                    folderId: true,
                    folder: { select: { id: true, name: true, color: true } },
                    createdAt: true,
                    updatedAt: true,
                },
                orderBy: { createdAt: "desc" },
                take: 100,
            }),
            prisma.link.aggregate({
                where: scopeWhere,
                _count: { _all: true },
                _sum: { clicks: true },
            }),
            prisma.link.count({
                where: { ...scopeWhere, isActive: true },
            }),
            prisma.link.count({
                where: {
                    ...scopeWhere,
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
            prisma.workspaceMember.findMany({
                where: { userId: session.user.id },
                include: {
                    workspace: {
                        include: { _count: { select: { members: true, links: true, folders: true } } },
                    },
                },
                orderBy: { createdAt: "asc" },
            }),
            prisma.campaignFolder.findMany({
                where: workspaceId ? { workspaceId } : { userId: session.user.id, workspaceId: null },
                include: { _count: { select: { links: true } } },
                orderBy: { createdAt: "asc" },
                take: 50,
            }),
            prisma.apiKey.findMany({
                where: { userId: session.user.id },
                select: {
                    id: true,
                    name: true,
                    keyPrefix: true,
                    scopes: true,
                    workspaceId: true,
                    workspace: { select: { id: true, name: true } },
                    lastUsedAt: true,
                    expiresAt: true,
                    revokedAt: true,
                    createdAt: true,
                },
                orderBy: { createdAt: "desc" },
                take: 30,
            }),
            prisma.bioPage.findMany({
                where: workspaceId ? { workspaceId } : { userId: session.user.id },
                select: {
                    id: true,
                    slug: true,
                    mode: true,
                    title: true,
                    theme: true,
                    isPublished: true,
                    views: true,
                    updatedAt: true,
                },
                orderBy: { updatedAt: "desc" },
                take: 30,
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
                    emailVerified: Boolean(session.user.emailVerified),
                    plan: session.user.plan || "free",
                    isAdmin: isAdminUser(session.user),
                    emailDeliveryConfigured: isEmailDeliveryConfigured(),
                },
                activeWorkspaceId: workspaceId,
                activeWorkspaceRole,
                stats: {
                    totalLinks: agg._count._all,
                    activeLinks: activeLinksCount,
                    totalClicks: agg._sum.clicks || 0,
                    protectedLinks: protectedLinksCount,
                },
                links: safeLinks,
                waitlist: waitlistEntries,
                workspaces: memberships.map((m) => ({
                    id: m.workspace.id,
                    name: m.workspace.name,
                    slug: m.workspace.slug,
                    role: m.role,
                    isOwner: m.workspace.ownerId === session.user.id,
                    memberCount: m.workspace._count.members,
                    linkCount: m.workspace._count.links,
                    folderCount: m.workspace._count.folders,
                })),
                folders: folders.map((f) => ({
                    id: f.id,
                    name: f.name,
                    color: f.color,
                    workspaceId: f.workspaceId,
                    linkCount: f._count.links,
                })),
                apiKeys,
                bioPages,
            },
            {
                status: 200,
                headers: { "Cache-Control": "private, no-store" },
            },
        );
    } catch (error) {
        captureServerError("api.dashboard.links.get", error);
        return NextResponse.json(
            { code: "INTERNAL_ERROR", message: "Could not load your synced links." },
            { status: 500 },
        );
    }
}
