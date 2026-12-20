import { NextResponse } from "next/server";
import { z } from "zod";
import { VALID_API_SCOPES, sanitizeApiScopes } from "@/lib/api-keys";
import { getServerSession } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { checkDistributedRateLimit, generateApiKeySecret, isJsonContentType } from "@/lib/security";
import { canEditWorkspace, getUserWorkspaceRole } from "@/lib/workspace-auth";

const createKeySchema = z.object({
    name: z.string().trim().min(2, "Key name must be at least 2 characters.").max(80),
    scopes: z.array(z.enum(VALID_API_SCOPES)).min(1, "Select at least one API scope.").max(VALID_API_SCOPES.length),
    workspaceId: z.string().trim().max(64).optional().nullable(),
    expiresInDays: z.coerce.number().int().min(1).max(365).optional().nullable(),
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
        const keys = await getPrisma().apiKey.findMany({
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
        });

        return NextResponse.json(
            { keys },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.keys.get", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to load API keys." }, { status: 500 });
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

    const rate = await checkDistributedRateLimit(`apikey:create:${session.user.id}`, { limit: 15, windowMs: 60 * 60_000 });
    if (!rate.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: "Too many API keys generated recently. Try again later." },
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
    if (rawBody?.expiresInDays === "" || rawBody?.expiresInDays === undefined) rawBody.expiresInDays = null;

    const parsed = createKeySchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid API key parameters." },
            { status: 422 },
        );
    }

    const scopes = sanitizeApiScopes(parsed.data.scopes);
    if (scopes.length === 0) {
        return NextResponse.json({ code: "VALIDATION_ERROR", message: "Select at least one valid scope." }, { status: 422 });
    }

    const targetWorkspaceId = parsed.data.workspaceId || null;
    if (targetWorkspaceId) {
        const role = await getUserWorkspaceRole(session.user.id, targetWorkspaceId);
        if (!canEditWorkspace(role)) {
            return NextResponse.json(
                { code: "FORBIDDEN", message: "ADMIN or EDITOR role required to scope a key to this workspace." },
                { status: 403 },
            );
        }
    }

    try {
        const prisma = getPrisma();
        const activeKeyCount = await prisma.apiKey.count({
            where: { userId: session.user.id, revokedAt: null },
        });
        if (activeKeyCount >= 10) {
            return NextResponse.json(
                { code: "LIMIT_REACHED", message: "Maximum of 10 active API keys per account. Revoke an unused key first." },
                { status: 422 },
            );
        }

        const { secret, prefix, hash } = generateApiKeySecret();
        const expiresAt = parsed.data.expiresInDays
            ? new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000)
            : null;

        const created = await prisma.apiKey.create({
            data: {
                userId: session.user.id,
                workspaceId: targetWorkspaceId,
                name: parsed.data.name,
                keyPrefix: prefix,
                keyHash: hash,
                scopes,
                expiresAt,
            },
            select: {
                id: true,
                name: true,
                keyPrefix: true,
                scopes: true,
                workspaceId: true,
                workspace: { select: { id: true, name: true } },
                expiresAt: true,
                createdAt: true,
            },
        });

        return NextResponse.json(
            {
                key: created,
                secret,
                notice: "Store this API key securely now. It will not be shown again.",
            },
            { status: 201, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.keys.post", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to create API key." }, { status: 500 });
    }
}
