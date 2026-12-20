import { getPrisma, isDatabaseConfigured } from "./prisma";
import { checkDistributedRateLimit, hashToken } from "./security";

export const VALID_API_SCOPES = ["links:read", "links:write", "stats:read", "mcp:use"];

export function sanitizeApiScopes(rawScopes = []) {
    if (!Array.isArray(rawScopes)) return [];
    const allowed = new Set(VALID_API_SCOPES);
    return Array.from(new Set(rawScopes.filter((s) => typeof s === "string" && allowed.has(s))));
}

export function hasRequiredScopes(grantedScopes = [], requiredScopes = []) {
    const set = new Set(grantedScopes || []);
    return requiredScopes.every((scope) => set.has(scope));
}

export function extractBearerToken(headers) {
    const auth = headers.get("authorization") || "";
    const match = auth.match(/^Bearer\s+(qrq_live_[a-f0-9]{24,96})$/i);
    return match ? match[1] : null;
}

/**
 * Authenticates an API key (`Authorization: Bearer qrq_live_...`),
 * enforces scopes, revocation, expiration, and distributed per-key rate limits.
 */
export async function authenticateApiKey(headers, requiredScopes = []) {
    if (!isDatabaseConfigured()) {
        return { ok: false, status: 503, code: "DATABASE_UNAVAILABLE", message: "Database is temporarily offline." };
    }

    const rawKey = extractBearerToken(headers);
    if (!rawKey) {
        return {
            ok: false,
            status: 401,
            code: "API_KEY_REQUIRED",
            message: "Provide a valid QRQuick API key via Authorization: Bearer qrq_live_...",
        };
    }

    const keyHash = hashToken(rawKey);
    const prisma = getPrisma();
    const record = await prisma.apiKey.findUnique({
        where: { keyHash },
        select: {
            id: true,
            userId: true,
            workspaceId: true,
            name: true,
            keyPrefix: true,
            scopes: true,
            revokedAt: true,
            expiresAt: true,
            user: {
                select: {
                    id: true,
                    email: true,
                    name: true,
                    plan: true,
                },
            },
        },
    });

    if (!record || record.revokedAt) {
        return {
            ok: false,
            status: 401,
            code: "INVALID_API_KEY",
            message: "API key is invalid or has been revoked.",
        };
    }

    if (record.expiresAt && record.expiresAt <= new Date()) {
        return {
            ok: false,
            status: 401,
            code: "EXPIRED_API_KEY",
            message: "API key has expired. Generate a new key in your QRQuick Dashboard.",
        };
    }

    if (requiredScopes.length > 0 && !hasRequiredScopes(record.scopes, requiredScopes)) {
        return {
            ok: false,
            status: 403,
            code: "INSUFFICIENT_SCOPE",
            message: `This API key lacks required scope(s): ${requiredScopes.join(", ")}.`,
        };
    }

    const rate = await checkDistributedRateLimit(`apikey:${record.id}:min`, {
        limit: 120,
        windowMs: 60_000,
    });
    if (!rate.allowed) {
        return {
            ok: false,
            status: 429,
            code: "RATE_LIMITED",
            retryAfterSec: rate.retryAfterSec,
            message: "API key rate limit reached (120 requests/minute). Please slow down.",
        };
    }

    // Update lastUsedAt non-blockingly
    prisma.apiKey
        .update({
            where: { id: record.id },
            data: { lastUsedAt: new Date() },
        })
        .catch(() => {});

    return {
        ok: true,
        apiKey: record,
        userId: record.userId,
        workspaceId: record.workspaceId,
        scopes: record.scopes,
        rateRemaining: rate.remaining,
    };
}
