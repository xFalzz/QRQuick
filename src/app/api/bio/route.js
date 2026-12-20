import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { bioPagePayloadSchema, validateBioSlug, validateSafeBioItemUrl } from "@/lib/bio-schemas";
import { captureServerError, recordMetric } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, isJsonContentType } from "@/lib/security";
import { screenUrlSafety } from "@/lib/url-safety";
import { canEditWorkspace, getUserWorkspaceRole } from "@/lib/workspace-auth";

export async function GET(request) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }
    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    try {
        const pages = await getPrisma().bioPage.findMany({
            where: { userId: session.user.id },
            orderBy: { updatedAt: "desc" },
            take: 30,
        });
        return NextResponse.json(
            { pages },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.bio.get", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to load bio pages." }, { status: 500 });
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
        return NextResponse.json(
            { code: "AUTH_REQUIRED", message: "Sign in to publish a live QRQuick Bio or Digital Menu page." },
            { status: 401 },
        );
    }

    const rate = await checkDistributedRateLimit(`bio:write:${session.user.id}`, { limit: 20, windowMs: 10 * 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many bio page edits. Please wait a moment." },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
        );
    }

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
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid page configuration." },
            { status: 422 },
        );
    }

    const slugCheck = validateBioSlug(parsed.data.slug);
    if (!slugCheck.valid || !slugCheck.slug) {
        return NextResponse.json({ code: "INVALID_SLUG", message: slugCheck.error || "Invalid page slug." }, { status: 422 });
    }

    const targetWorkspaceId = parsed.data.workspaceId || null;
    if (targetWorkspaceId) {
        const role = await getUserWorkspaceRole(session.user.id, targetWorkspaceId);
        if (!canEditWorkspace(role)) {
            return NextResponse.json({ code: "FORBIDDEN", message: "Insufficient workspace permissions." }, { status: 403 });
        }
    }

    // Validate & anti-phishing screen every item URL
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
                recordMetric("qrquick.safety.blocked", 1, { category: safety.category || "phishing" });
                return NextResponse.json(
                    { code: safety.code || "UNSAFE_URL", message: `Item "${item.title}": ${safety.reason}` },
                    { status: 422 },
                );
            }
        }
        sanitizedItems.push({ ...item, url: urlCheck.url });
    }

    try {
        const prisma = getPrisma();
        const existingCount = await prisma.bioPage.count({ where: { userId: session.user.id } });
        if (existingCount >= 15) {
            return NextResponse.json(
                { code: "LIMIT_REACHED", message: "Maximum of 15 bio/menu pages per account reached." },
                { status: 422 },
            );
        }

        const page = await prisma.bioPage.create({
            data: {
                slug: slugCheck.slug,
                userId: session.user.id,
                workspaceId: targetWorkspaceId,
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

        recordMetric("qrquick.bio.saved", 1, { mode: page.mode, action: "create" });
        return NextResponse.json({ page }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
        if (error?.code === "P2002") {
            return NextResponse.json(
                { code: "SLUG_TAKEN", message: `The page handle "/u/${slugCheck.slug}" is already taken.` },
                { status: 409 },
            );
        }
        captureServerError("api.bio.post", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Could not publish bio/menu page." }, { status: 500 });
    }
}
