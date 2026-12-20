import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { sendWorkspaceInviteEmail } from "@/lib/email";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, generateInviteToken, hashToken, isJsonContentType } from "@/lib/security";
import { getCanonicalBaseUrl } from "@/lib/url-validation";
import { canAdminWorkspace, getUserWorkspaceRole } from "@/lib/workspace-auth";

const inviteSchema = z.object({
    email: z.string().trim().email("Enter a valid member email address.").max(255),
    role: z.enum(["ADMIN", "EDITOR", "VIEWER"]).default("EDITOR"),
});

const updateMemberSchema = z.object({
    memberUserId: z.string().min(1).max(64),
    role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
});

export async function POST(request, context) {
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

    const { id: workspaceId } = await context.params;
    const callerRole = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!canAdminWorkspace(callerRole)) {
        return NextResponse.json({ code: "FORBIDDEN", message: "Only workspace ADMINs can invite members." }, { status: 403 });
    }

    const rate = await checkDistributedRateLimit(`ws:invite:${workspaceId}`, { limit: 20, windowMs: 60 * 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many invitations sent for this workspace. Try later." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Body must be JSON." }, { status: 400 });
    }

    const parsed = inviteSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid invite details." },
            { status: 422 },
        );
    }

    const targetEmail = parsed.data.email.toLowerCase();

    try {
        const prisma = getPrisma();
        const workspace = await prisma.workspace.findUnique({
            where: { id: workspaceId },
            select: { id: true, name: true },
        });
        if (!workspace) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Workspace not found." }, { status: 404 });
        }

        const existingUser = await prisma.user.findUnique({
            where: { email: targetEmail },
            select: { id: true },
        });
        if (existingUser) {
            const alreadyMember = await prisma.workspaceMember.findUnique({
                where: { workspaceId_userId: { workspaceId, userId: existingUser.id } },
                select: { id: true },
            });
            if (alreadyMember) {
                return NextResponse.json(
                    { code: "ALREADY_MEMBER", message: "This user is already a member of this workspace." },
                    { status: 409 },
                );
            }
        }

        const rawToken = generateInviteToken();
        const tokenHash = hashToken(rawToken);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        const invite = await prisma.workspaceInvite.create({
            data: {
                workspaceId,
                email: targetEmail,
                role: parsed.data.role,
                tokenHash,
                invitedById: session.user.id,
                expiresAt,
            },
            select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
        });

        const inviteUrl = `${getCanonicalBaseUrl()}/invite/${rawToken}`;
        const emailResult = await sendWorkspaceInviteEmail({
            to: targetEmail,
            inviterName: session.user.name || session.user.email,
            workspaceName: workspace.name,
            role: parsed.data.role,
            inviteUrl,
        });

        return NextResponse.json(
            {
                ok: true,
                invite,
                inviteUrl,
                emailSent: emailResult.sent,
            },
            { status: 201, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.workspaces.members.post", error, { workspaceId });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to create workspace invitation." }, { status: 500 });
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

    const { id: workspaceId } = await context.params;
    const callerRole = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!canAdminWorkspace(callerRole)) {
        return NextResponse.json({ code: "FORBIDDEN", message: "Only workspace ADMINs can change member roles." }, { status: 403 });
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Body must be JSON." }, { status: 400 });
    }

    const parsed = updateMemberSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid member role payload." }, { status: 422 });
    }

    try {
        const prisma = getPrisma();
        const target = await prisma.workspaceMember.findUnique({
            where: { workspaceId_userId: { workspaceId, userId: parsed.data.memberUserId } },
            select: { id: true, role: true },
        });
        if (!target) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Workspace member not found." }, { status: 404 });
        }

        if (target.role === "ADMIN" && parsed.data.role !== "ADMIN") {
            const adminCount = await prisma.workspaceMember.count({
                where: { workspaceId, role: "ADMIN" },
            });
            if (adminCount <= 1) {
                return NextResponse.json(
                    { code: "LAST_ADMIN", message: "A workspace must keep at least one ADMIN." },
                    { status: 422 },
                );
            }
        }

        const updated = await prisma.workspaceMember.update({
            where: { id: target.id },
            data: { role: parsed.data.role },
            select: { id: true, userId: true, role: true },
        });

        return NextResponse.json({ ok: true, member: updated }, { status: 200 });
    } catch (error) {
        captureServerError("api.workspaces.members.patch", error, { workspaceId });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to update member role." }, { status: 500 });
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

    const { id: workspaceId } = await context.params;
    const { searchParams } = new URL(request.url);
    const memberUserId = searchParams.get("userId");
    const inviteId = searchParams.get("inviteId");

    const callerRole = await getUserWorkspaceRole(session.user.id, workspaceId);
    const isSelfLeave = Boolean(memberUserId && memberUserId === session.user.id);
    if (!isSelfLeave && !canAdminWorkspace(callerRole)) {
        return NextResponse.json({ code: "FORBIDDEN", message: "Only workspace ADMINs can remove members or invites." }, { status: 403 });
    }

    try {
        const prisma = getPrisma();
        if (inviteId) {
            await prisma.workspaceInvite.deleteMany({ where: { id: inviteId, workspaceId } });
            return NextResponse.json({ ok: true, revokedInviteId: inviteId }, { status: 200 });
        }

        if (!memberUserId) {
            return NextResponse.json({ code: "VALIDATION_ERROR", message: "Provide userId or inviteId query parameter." }, { status: 422 });
        }

        const target = await prisma.workspaceMember.findUnique({
            where: { workspaceId_userId: { workspaceId, userId: memberUserId } },
            select: { id: true, role: true },
        });
        if (!target) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Member not found." }, { status: 404 });
        }

        if (target.role === "ADMIN") {
            const adminCount = await prisma.workspaceMember.count({ where: { workspaceId, role: "ADMIN" } });
            if (adminCount <= 1) {
                return NextResponse.json(
                    { code: "LAST_ADMIN", message: "Cannot remove the last ADMIN. Promote another member or delete the workspace." },
                    { status: 422 },
                );
            }
        }

        await prisma.workspaceMember.delete({ where: { id: target.id } });
        return NextResponse.json({ ok: true, removedUserId: memberUserId }, { status: 200 });
    } catch (error) {
        captureServerError("api.workspaces.members.delete", error, { workspaceId });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to remove member." }, { status: 500 });
    }
}
