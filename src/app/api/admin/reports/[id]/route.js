import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession, isAdminUser } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { isJsonContentType } from "@/lib/security";
import { extractShortCodeFromInput } from "@/lib/url-validation";

const moderationActionSchema = z.object({
    action: z.enum(["resolve", "dismiss", "reopen", "suspend_link", "restore_link"]),
    resolutionNote: z.string().trim().max(500).optional().nullable(),
});

export async function PATCH(request, context) {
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
    if (!isAdminUser(session.user)) {
        return NextResponse.json(
            { code: "FORBIDDEN", message: "Admin moderation privileges are required." },
            { status: 403 },
        );
    }

    const { id } = await context.params;
    if (!id || id.length > 64) {
        return NextResponse.json({ code: "INVALID_ID", message: "Invalid report ID." }, { status: 400 });
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Request body must be valid JSON." }, { status: 400 });
    }

    const parsed = moderationActionSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid moderation action." },
            { status: 422 },
        );
    }

    try {
        const prisma = getPrisma();
        const report = await prisma.abuseReport.findUnique({ where: { id } });
        if (!report) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Abuse report not found." }, { status: 404 });
        }

        let targetSlug = report.shortLink || null;
        if (!targetSlug && report.targetUrl) {
            const extracted = extractShortCodeFromInput(report.targetUrl);
            if (extracted.ok) targetSlug = extracted.shortCode;
        }

        const { action, resolutionNote } = parsed.data;
        let nextStatus = report.status;
        let actionTaken = action;
        let linkAffected = false;

        if (action === "resolve") {
            nextStatus = "resolved";
        } else if (action === "dismiss") {
            nextStatus = "dismissed";
        } else if (action === "reopen") {
            nextStatus = "open";
        } else if (action === "suspend_link" || action === "restore_link") {
            if (!targetSlug) {
                return NextResponse.json(
                    {
                        code: "NO_LINK_MATCH",
                        message: "This report does not reference a local QRQuick short code to suspend or restore.",
                    },
                    { status: 422 },
                );
            }
            const nextActive = action === "restore_link";
            const updatedLinks = await prisma.link.updateMany({
                where: { shortLink: targetSlug },
                data: { isActive: nextActive },
            });
            linkAffected = updatedLinks.count > 0;
            nextStatus = action === "suspend_link" ? "resolved" : report.status;
            actionTaken = action === "suspend_link" ? "link_suspended" : "link_restored";
        }

        const now = new Date();
        const [updatedReport] = await prisma.$transaction([
            prisma.abuseReport.update({
                where: { id: report.id },
                data: {
                    status: nextStatus,
                    reviewedById: session.user.id,
                    reviewedAt: now,
                    resolutionNote: resolutionNote !== undefined ? resolutionNote : report.resolutionNote,
                    actionTaken,
                },
            }),
            prisma.auditLog.create({
                data: {
                    actorId: session.user.id,
                    action: `moderation.${actionTaken}`,
                    targetType: linkAffected ? "link" : "abuse_report",
                    targetId: linkAffected && targetSlug ? targetSlug : report.id,
                    metadata: {
                        reportId: report.id,
                        shortLink: targetSlug,
                        nextStatus,
                        resolutionNote: resolutionNote || null,
                    },
                },
            }),
        ]);

        return NextResponse.json(
            {
                ok: true,
                report: updatedReport,
                linkAffected,
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.admin.reports.patch", error, { reportId: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to apply moderation action." }, { status: 500 });
    }
}
