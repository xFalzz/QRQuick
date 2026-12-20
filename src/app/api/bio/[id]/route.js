import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { bioPagePayloadSchema, validateBioSlug, validateSafeBioItemUrl } from "@/lib/bio-schemas";
import { captureServerError, recordMetric } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { isJsonContentType } from "@/lib/security";
import { screenUrlSafety } from "@/lib/url-safety";
import { canEditWorkspace, getUserWorkspaceRole } from "@/lib/workspace-auth";

async function canManageBioPage(page, userId) {
    if (page.workspaceId) {
        const role = await getUserWorkspaceRole(userId, page.workspaceId);
        return canEditWorkspace(role);
    }
    return page.userId === userId;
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
    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Body must be JSON." }, { status: 400 });
    }
    if (rawBody?.workspaceId === "") rawBody.workspaceId = null;

    const parsed = bioPagePayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid bio page update." },
            { status: 422 },
        );
    }

    const slugCheck = validateBioSlug(parsed.data.slug);
    if (!slugCheck.valid || !slugCheck.slug) {
        return NextResponse.json({ code: "INVALID_SLUG", message: slugCheck.error || "Invalid slug." }, { status: 422 });
    }

    try {
        const prisma = getPrisma();
        const existing = await prisma.bioPage.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Bio page not found." }, { status: 404 });
        }
        if (!(await canManageBioPage(existing, session.user.id))) {
            return NextResponse.json({ code: "FORBIDDEN", message: "Permission denied." }, { status: 403 });
        }

        const sanitizedItems = [];
        for (const item of parsed.data.items) {
            const urlCheck = validateSafeBioItemUrl(item.url);
            if (!urlCheck.valid) {
                return NextResponse.json(
                    { code: "INVALID_ITEM_URL", message: `Item "${item.title}": ${urlCheck.error}` },
                    { status: 422 },
                );
            }
            if (urlCheck.url && /^https?:\/\//i.test(urlCheck.url)) {
                const safety = await screenUrlSafety(urlCheck.url);
                if (!safety.safe) {
                    return NextResponse.json(
                        { code: safety.code || "UNSAFE_URL", message: `Item "${item.title}": ${safety.reason}` },
                        { status: 422 },
                    );
                }
            }
            sanitizedItems.push({ ...item, url: urlCheck.url });
        }

        const updated = await prisma.bioPage.update({
            where: { id: existing.id },
            data: {
                slug: slugCheck.slug,
                mode: parsed.data.mode,
                title: parsed.data.title,
                subtitle: parsed.data.subtitle || null,
                badge: parsed.data.badge || null,
                theme: parsed.data.theme,
                accentColor: parsed.data.accentColor,
                items: sanitizedItems,
                isPublished: parsed.data.isPublished,
            },
        });

        recordMetric("qrquick.bio.saved", 1, { mode: updated.mode, action: "update" });
        return NextResponse.json({ page: updated }, { status: 200 });
    } catch (error) {
        if (error?.code === "P2002") {
            return NextResponse.json(
                { code: "SLUG_TAKEN", message: `The handle "/u/${slugCheck.slug}" is already taken.` },
                { status: 409 },
            );
        }
        captureServerError("api.bio.patch", error, { bioId: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Could not update bio page." }, { status: 500 });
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
    try {
        const prisma = getPrisma();
        const existing = await prisma.bioPage.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Bio page not found." }, { status: 404 });
        }
        if (!(await canManageBioPage(existing, session.user.id))) {
            return NextResponse.json({ code: "FORBIDDEN", message: "Permission denied." }, { status: 403 });
        }

        await prisma.bioPage.delete({ where: { id: existing.id } });
        return NextResponse.json({ deleted: true, id: existing.id }, { status: 200 });
    } catch (error) {
        captureServerError("api.bio.delete", error, { bioId: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Could not delete bio page." }, { status: 500 });
    }
}
