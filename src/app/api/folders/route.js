import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { isJsonContentType } from "@/lib/security";
import { canEditWorkspace, canViewWorkspace, getUserWorkspaceRole } from "@/lib/workspace-auth";

const createFolderSchema = z.object({
    name: z.string().trim().min(1, "Folder name is required.").max(64),
    color: z
        .string()
        .trim()
        .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code.")
        .optional()
        .default("#1D4ED8"),
    workspaceId: z.string().trim().max(64).optional().nullable(),
});

export async function GET(request) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }
    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") || null;

    if (workspaceId) {
        const role = await getUserWorkspaceRole(session.user.id, workspaceId);
        if (!canViewWorkspace(role)) {
            return NextResponse.json({ code: "FORBIDDEN", message: "Workspace access denied." }, { status: 403 });
        }
    }

    try {
        const prisma = getPrisma();
        const folders = await prisma.campaignFolder.findMany({
            where: workspaceId ? { workspaceId } : { userId: session.user.id, workspaceId: null },
            include: { _count: { select: { links: true } } },
            orderBy: { createdAt: "asc" },
            take: 50,
        });

        return NextResponse.json(
            {
                folders: folders.map((f) => ({
                    id: f.id,
                    name: f.name,
                    color: f.color,
                    workspaceId: f.workspaceId,
                    linkCount: f._count.links,
                    createdAt: f.createdAt,
                })),
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.folders.get", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to load folders." }, { status: 500 });
    }
}

export async function POST(request) {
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

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Body must be JSON." }, { status: 400 });
    }
    if (rawBody?.workspaceId === "") rawBody.workspaceId = null;

    const parsed = createFolderSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid folder data." },
            { status: 422 },
        );
    }

    const targetWorkspaceId = parsed.data.workspaceId || null;
    if (targetWorkspaceId) {
        const role = await getUserWorkspaceRole(session.user.id, targetWorkspaceId);
        if (!canEditWorkspace(role)) {
            return NextResponse.json(
                { code: "FORBIDDEN", message: "ADMIN or EDITOR role required to create workspace folders." },
                { status: 403 },
            );
        }
    }

    try {
        const prisma = getPrisma();
        const folder = await prisma.campaignFolder.create({
            data: {
                name: parsed.data.name,
                color: parsed.data.color,
                userId: session.user.id,
                workspaceId: targetWorkspaceId,
            },
            include: { _count: { select: { links: true } } },
        });

        return NextResponse.json(
            {
                folder: {
                    id: folder.id,
                    name: folder.name,
                    color: folder.color,
                    workspaceId: folder.workspaceId,
                    linkCount: folder._count.links,
                    createdAt: folder.createdAt,
                },
            },
            { status: 201 },
        );
    } catch (error) {
        captureServerError("api.folders.post", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Could not create campaign folder." }, { status: 500 });
    }
}

export async function DELETE(request) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }
    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
        return NextResponse.json({ code: "VALIDATION_ERROR", message: "Folder id is required." }, { status: 422 });
    }

    try {
        const prisma = getPrisma();
        const folder = await prisma.campaignFolder.findUnique({
            where: { id },
            select: { id: true, userId: true, workspaceId: true },
        });
        if (!folder) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Folder not found." }, { status: 404 });
        }

        if (folder.workspaceId) {
            const role = await getUserWorkspaceRole(session.user.id, folder.workspaceId);
            if (!canEditWorkspace(role)) {
                return NextResponse.json({ code: "FORBIDDEN", message: "Insufficient workspace permissions." }, { status: 403 });
            }
        } else if (folder.userId !== session.user.id) {
            return NextResponse.json({ code: "FORBIDDEN", message: "Folder access denied." }, { status: 403 });
        }

        await prisma.campaignFolder.delete({ where: { id: folder.id } });
        return NextResponse.json({ deleted: true, id: folder.id }, { status: 200 });
    } catch (error) {
        captureServerError("api.folders.delete", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Could not delete folder." }, { status: 500 });
    }
}
