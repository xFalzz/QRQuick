import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, isJsonContentType } from "@/lib/security";
import { slugifyWorkspaceName } from "@/lib/workspace-auth";

const createWorkspaceSchema = z.object({
    name: z.string().trim().min(2, "Workspace name must be at least 2 characters.").max(80),
});

export async function GET(request) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    try {
        const prisma = getPrisma();
        const memberships = await prisma.workspaceMember.findMany({
            where: { userId: session.user.id },
            include: {
                workspace: {
                    include: {
                        _count: {
                            select: { members: true, links: true, folders: true },
                        },
                    },
                },
            },
            orderBy: { createdAt: "asc" },
        });

        const workspaces = memberships.map((m) => ({
            id: m.workspace.id,
            name: m.workspace.name,
            slug: m.workspace.slug,
            role: m.role,
            isOwner: m.workspace.ownerId === session.user.id,
            memberCount: m.workspace._count.members,
            linkCount: m.workspace._count.links,
            folderCount: m.workspace._count.folders,
            createdAt: m.workspace.createdAt,
        }));

        return NextResponse.json(
            { workspaces },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.workspaces.get", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to load workspaces." }, { status: 500 });
    }
}

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json(
            { code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." },
            { status: 415 },
        );
    }

    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    const rate = await checkDistributedRateLimit(`ws:create:${session.user.id}`, { limit: 10, windowMs: 60 * 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many workspaces created recently. Please try later." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Request body must be valid JSON." }, { status: 400 });
    }

    const parsed = createWorkspaceSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid workspace name." },
            { status: 422 },
        );
    }

    try {
        const prisma = getPrisma();
        const existingCount = await prisma.workspace.count({ where: { ownerId: session.user.id } });
        if (existingCount >= 10) {
            return NextResponse.json(
                { code: "LIMIT_REACHED", message: "Maximum of 10 owned workspaces per account reached." },
                { status: 422 },
            );
        }

        const baseSlug = slugifyWorkspaceName(parsed.data.name);
        const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

        const workspace = await prisma.workspace.create({
            data: {
                name: parsed.data.name,
                slug,
                ownerId: session.user.id,
                members: {
                    create: {
                        userId: session.user.id,
                        role: "ADMIN",
                    },
                },
            },
            include: {
                _count: { select: { members: true, links: true, folders: true } },
            },
        });

        return NextResponse.json(
            {
                workspace: {
                    id: workspace.id,
                    name: workspace.name,
                    slug: workspace.slug,
                    role: "ADMIN",
                    isOwner: true,
                    memberCount: workspace._count.members,
                    linkCount: workspace._count.links,
                    folderCount: workspace._count.folders,
                    createdAt: workspace.createdAt,
                },
            },
            { status: 201, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.workspaces.post", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Could not create workspace." }, { status: 500 });
    }
}
