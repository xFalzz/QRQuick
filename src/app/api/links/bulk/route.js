import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateApiKey } from "@/lib/api-keys";
import { getServerSession } from "@/lib/auth";
import { captureServerError, recordMetric } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, generateShortCode, isJsonContentType } from "@/lib/security";
import { screenUrlSafety } from "@/lib/url-safety";
import { getCanonicalBaseUrl, validateCustomSlug, validateTargetUrl } from "@/lib/url-validation";
import { validateWorkspaceAndFolderAccess } from "@/lib/workspace-auth";

const MAX_DYNAMIC_BULK_ROWS = 50;

const bulkItemSchema = z.object({
    label: z.string().trim().max(120).optional().nullable(),
    longLink: z.string().trim().min(1).max(2048),
    customSlug: z.string().trim().max(40).optional().nullable(),
});

const bulkCreateSchema = z.object({
    items: z.array(bulkItemSchema).min(1, "Add at least one row.").max(MAX_DYNAMIC_BULK_ROWS, `Maximum ${MAX_DYNAMIC_BULK_ROWS} dynamic links per batch.`),
    workspaceId: z.string().trim().max(64).optional().nullable(),
    folderId: z.string().trim().max(64).optional().nullable(),
});

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json({ code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." }, { status: 415 });
    }
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is temporarily offline." }, { status: 503 });
    }

    // Support either authenticated account session or Bearer API key (links:write)
    let actorUserId = null;
    let keyWorkspaceId = null;
    if (request.headers.get("authorization")?.startsWith("Bearer ")) {
        const apiAuth = await authenticateApiKey(request.headers, ["links:write"]);
        if (!apiAuth.ok) {
            return NextResponse.json({ code: apiAuth.code, message: apiAuth.message }, { status: apiAuth.status });
        }
        actorUserId = apiAuth.userId;
        keyWorkspaceId = apiAuth.workspaceId;
    } else {
        const session = await getServerSession(request.headers);
        if (!session?.user?.id) {
            return NextResponse.json(
                { code: "AUTH_REQUIRED", message: "Sign in to a free QRQuick account to generate Bulk Dynamic Trackable QR links." },
                { status: 401 },
            );
        }
        actorUserId = session.user.id;
    }

    const rate = await checkDistributedRateLimit(`links:bulk:${actorUserId}`, { limit: 6, windowMs: 10 * 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Bulk dynamic batch limit reached (6 batches / 10 minutes). Please wait shortly." },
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
    if (rawBody?.folderId === "") rawBody.folderId = null;

    const parsed = bulkCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid bulk payload." },
            { status: 422 },
        );
    }

    const scopeCheck = await validateWorkspaceAndFolderAccess({
        userId: actorUserId,
        workspaceId: keyWorkspaceId || parsed.data.workspaceId || null,
        folderId: parsed.data.folderId || null,
    });
    if (!scopeCheck.ok) {
        return NextResponse.json({ code: "FORBIDDEN_SCOPE", message: scopeCheck.message }, { status: scopeCheck.status });
    }

    const requestHost = request.headers.get("host")?.split(":")[0];
    const blockedHosts = requestHost ? [requestHost] : [];
    const prisma = getPrisma();
    const baseUrl = getCanonicalBaseUrl();

    const created = [];
    const failed = [];

    try {
        for (let i = 0; i < parsed.data.items.length; i += 1) {
            const row = parsed.data.items[i];
            const index = i + 1;
            const label = row.label || `bulk-${String(index).padStart(3, "0")}`;

            const urlCheck = validateTargetUrl(row.longLink, { allowImplicitHttps: true, blockedHosts });
            if (!urlCheck.valid) {
                failed.push({ index, label, longLink: row.longLink, error: urlCheck.error });
                continue;
            }

            const safety = await screenUrlSafety(urlCheck.url);
            if (!safety.safe) {
                recordMetric("qrquick.safety.blocked", 1, { category: safety.category || "phishing" });
                failed.push({ index, label, longLink: row.longLink, error: safety.reason });
                continue;
            }

            const slugCheck = validateCustomSlug(row.customSlug || null);
            if (!slugCheck.valid) {
                failed.push({ index, label, longLink: row.longLink, error: slugCheck.error });
                continue;
            }

            let saved = null;
            let lastErr = "Could not allocate short code.";
            for (let attempt = 0; attempt < (slugCheck.slug ? 1 : 4); attempt += 1) {
                const shortLink = slugCheck.slug || generateShortCode(8);
                try {
                    saved = await prisma.link.create({
                        data: {
                            shortLink,
                            longLink: urlCheck.url,
                            label: label.slice(0, 120),
                            qrType: "shortener",
                            userId: actorUserId,
                            workspaceId: scopeCheck.workspaceId,
                            folderId: scopeCheck.folderId,
                            isActive: true,
                        },
                        select: {
                            id: true,
                            shortLink: true,
                            longLink: true,
                            label: true,
                        },
                    });
                    break;
                } catch (err) {
                    if (err?.code === "P2002") {
                        lastErr = slugCheck.slug ? `Alias "${slugCheck.slug}" is already taken.` : "Short code collision.";
                        continue;
                    }
                    throw err;
                }
            }

            if (saved) {
                created.push({
                    index,
                    id: saved.id,
                    label: saved.label || label,
                    shortLink: saved.shortLink,
                    shortUrl: `${baseUrl}/${saved.shortLink}`,
                    longLink: saved.longLink,
                });
            } else {
                failed.push({ index, label, longLink: row.longLink, error: lastErr });
            }
        }

        recordMetric("qrquick.bulk.created", created.length, {
            outcome: failed.length === 0 ? "all_ok" : "partial",
        });

        return NextResponse.json(
            {
                ok: true,
                createdCount: created.length,
                failedCount: failed.length,
                created,
                failed,
            },
            { status: created.length > 0 ? 201 : 422, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.links.bulk.post", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Bulk dynamic link creation failed." }, { status: 500 });
    }
}
