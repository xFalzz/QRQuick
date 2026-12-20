import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, hashToken, isJsonContentType } from "@/lib/security";

const acceptSchema = z.object({
    token: z.string().trim().min(12).max(128),
});

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json({ code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." }, { status: 415 });
    }
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in to accept this workspace invitation." }, { status: 401 });
    }

    const rate = await checkDistributedRateLimit(`ws:accept:${session.user.id}`, { limit: 15, windowMs: 10 * 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many invite attempts. Please wait a moment." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Body must be JSON." }, { status: 400 });
    }

    const parsed = acceptSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid invitation token." }, { status: 422 });
    }

    try {
        const prisma = getPrisma();
        const tokenHash = hashToken(parsed.data.token);
        const invite = await prisma.workspaceInvite.findUnique({
            where: { tokenHash },
            include: { workspace: { select: { id: true, name: true, slug: true } } },
        });

        if (!invite || invite.acceptedAt || invite.expiresAt <= new Date()) {
            return NextResponse.json(
                { code: "INVALID_OR_EXPIRED", message: "This invitation is invalid, already used, or expired." },
                { status: 410 },
            );
        }

        if (invite.email.toLowerCase() !== session.user.email.toLowerCase()) {
            return NextResponse.json(
                {
                    code: "EMAIL_MISMATCH",
                    message: `This invitation was issued for ${invite.email}. Sign in with that email address to accept it.`,
                },
                { status: 403 },
            );
        }

        await prisma.$transaction([
            prisma.workspaceMember.upsert({
                where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId: session.user.id } },
                create: { workspaceId: invite.workspaceId, userId: session.user.id, role: invite.role },
                update: { role: invite.role },
            }),
            prisma.workspaceInvite.update({
                where: { id: invite.id },
                data: { acceptedAt: new Date() },
            }),
        ]);

        return NextResponse.json(
            {
                ok: true,
                workspace: invite.workspace,
                role: invite.role,
            },
            { status: 200 },
        );
    } catch (error) {
        captureServerError("api.workspaces.invites.accept", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to accept workspace invitation." }, { status: 500 });
    }
}
