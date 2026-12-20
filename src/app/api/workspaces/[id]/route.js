import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { isJsonContentType } from "@/lib/security";
import { canAdminWorkspace, canViewWorkspace, getUserWorkspaceRole } from "@/lib/workspace-auth";

const renameSchema = z.object({
    name: z.string().trim().min(2).max(80),
});

export async function GET(request, context) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    const { id } = await context.params;
    const role = await getUserWorkspaceRole(session.user.id, id);
    if (!canViewWorkspace(role)) {
        return NextResponse.json({ code: "FORBIDDEN", message: "You are not a member of this workspace." }, { status: 403 });
    }

    try {
        const prisma = getPrisma();
        const workspace = await prisma.workspace.findUnique({
            where: { id },
            include: {
                members: {
                    include: {
                        user: { select: { id: true, name: true, email: true } },
                    },
                    orderBy: { createdAt: "asc" },
                },
                invites: canAdminWorkspace(role)
                    ? {
                          where: { acceptedAt: null, expiresAt: { gt: new Date() } },
                          select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
                          orderBy: { createdAt: "desc" },
                      }
                    : false,
                folders: {
                    orderBy: { createdAt: "asc" },
                    include: { _count: { select: { links: true } } },
                },
            },
        });

        if (!workspace) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Workspace not found." }, { status: 404 });
        }

        return NextResponse.json(
            {
                workspace: {
                    id: workspace.id,
                    name: workspace.name,
                    slug: workspace.slug,
                    ownerId: workspace.ownerId,
                    myRole: role,
                    members: workspace.members.map((m) => ({
                        id: m.id,
                        userId: m.userId,
                        name: m.user.name,
                        email: m.user.email,
                        role: m.role,
                        createdAt: m.createdAt,
                    })),
                    invites: Array.isArray(workspace.invites) ? workspace.invites : [],
                    folders: workspace.folders.map((f) => ({
                        id: f.id,
                        name: f.name,
                        color: f.color,
                        linkCount: f._count.links,
                    })),
                },
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.workspaces.id.get", error, { workspaceId: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to load workspace details." }, { status: 500 });
    }
}

export async function PATCH(request, context) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json({ code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." }, { status: 415 });
    }
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    const { id } = await context.params;
    const role = await getUserWorkspaceRole(session.user.id, id);
    if (!canAdminWorkspace(role)) {
        return NextResponse.json({ code: "FORBIDDEN", message: "Only workspace ADMINs can rename this workspace." }, { status: 403 });
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Body must be JSON." }, { status: 400 });
    }

    const parsed = renameSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json({ code: "VALIDATION_ERROR", message: "Workspace name must be 2-80 characters." }, { status: 422 });
    }

    try {
        const updated = await getPrisma().workspace.update({
            where: { id },
            data: { name: parsed.data.name },
            select: { id: true, name: true, slug: true },
        });
        return NextResponse.json({ workspace: updated }, { status: 200 });
    } catch (error) {
        captureServerError("api.workspaces.id.patch", error, { workspaceId: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Could not update workspace." }, { status: 500 });
    }
}

export async function DELETE(request, context) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    const { id } = await context.params;
    const role = await getUserWorkspaceRole(session.user.id, id);
    if (!canAdminWorkspace(role)) {
        return NextResponse.json({ code: "FORBIDDEN", message: "Only workspace ADMINs can delete this workspace." }, { status: 403 });
    }

    try {
        await getPrisma().workspace.delete({ where: { id } });
        return NextResponse.json({ deleted: true, id }, { status: 200 });
    } catch (error) {
        captureServerError("api.workspaces.id.delete", error, { workspaceId: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Could not delete workspace." }, { status: 500 });
    }
}
