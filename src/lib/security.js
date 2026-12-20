import crypto from "node:crypto";
import { promisify } from "node:util";
import { getPrisma, isDatabaseConfigured } from "./prisma";

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const SHORT_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function generateShortCode(length = 8) {
    let result = "";
    for (let i = 0; i < length; i += 1) {
        result += SHORT_CODE_ALPHABET[crypto.randomInt(0, SHORT_CODE_ALPHABET.length)];
    }
    return result;
}

export function generateEditToken() {
    return crypto.randomBytes(24).toString("base64url");
}

export function generateInviteToken() {
    return crypto.randomBytes(24).toString("base64url");
}

export function generateApiKeySecret() {
    const rawHex = crypto.randomBytes(24).toString("hex");
    const secret = `qrq_live_${rawHex}`;
    const prefix = secret.slice(0, 16);
    const hash = hashToken(secret);
    return { secret, prefix, hash };
}

export function hashToken(token) {
    return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function verifyTokenHash(providedToken, storedHash) {
    if (!providedToken || !storedHash) return false;
    const computed = hashToken(providedToken);
    const a = Buffer.from(computed, "hex");
    const b = Buffer.from(storedHash, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

export async function hashLinkPassword(password) {
    const raw = String(password ?? "");
    if (!raw || raw.length > 128) {
        throw new Error("Invalid password length.");
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = await scryptAsync(raw, salt, 32, SCRYPT_PARAMS);
    return `${salt}:${Buffer.from(derived).toString("hex")}`;
}

export async function verifyLinkPassword(password, storedHash) {
    const raw = String(password ?? "");
    if (!raw || raw.length > 128 || !storedHash || !storedHash.includes(":")) return false;
    const [salt, expectedHex] = storedHash.split(":");
    if (!salt || !expectedHex || !/^[0-9a-f]+$/i.test(expectedHex)) return false;
    const derived = Buffer.from(await scryptAsync(raw, salt, 32, SCRYPT_PARAMS));
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
}

function getAnalyticsSalt() {
    if (process.env.ANALYTICS_SALT && process.env.ANALYTICS_SALT.length >= 16) {
        return process.env.ANALYTICS_SALT;
    }
    if (process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_SECRET.length >= 16) {
        return crypto
            .createHmac("sha256", process.env.BETTER_AUTH_SECRET)
            .update("qrquick-analytics-salt-v1")
            .digest("hex");
    }
    if (process.env.NODE_ENV === "production") {
        if (!globalThis.__qrquickEphemeralSalt) {
            globalThis.__qrquickEphemeralSalt = crypto.randomBytes(32).toString("hex");
        }
        return globalThis.__qrquickEphemeralSalt;
    }
    return "qrquick-dev-local-salt";
}

export function hashDailyVisitor(ip, userAgent) {
    const day = new Date().toISOString().slice(0, 10);
    const salt = getAnalyticsSalt();
    return crypto
        .createHmac("sha256", salt)
        .update(`${day}:${ip || "unknown"}:${(userAgent || "").slice(0, 80)}`)
        .digest("hex");
}

export function getClientIp(headers) {
    if (process.env.VERCEL === "1") {
        const vercelIp = headers.get("x-vercel-forwarded-for") || headers.get("x-real-ip");
        if (vercelIp) return vercelIp.split(",")[0].trim();
    }
    const forwarded = headers.get("x-forwarded-for");
    if (forwarded) {
        return forwarded.split(",")[0].trim();
    }
    return headers.get("x-real-ip") || "unknown";
}

const BOT_UA_RE =
    /bot|crawler|spider|slurp|facebookexternalhit|whatsapp|telegrambot|slackbot|discordbot|preview|curl|wget|headless|lighthouse|pingdom|uptime/i;

export function parseUserAgent(ua = "") {
    const s = String(ua);
    const isBot = !s || BOT_UA_RE.test(s);

    let deviceType = "desktop";
    if (isBot) {
        deviceType = "bot";
    } else if (/ipad|tablet|playbook|silk/i.test(s)) {
        deviceType = "tablet";
    } else if (/mobi|iphone|android/i.test(s)) {
        deviceType = "mobile";
    }

    let os = "Other";
    if (/iphone|ipad|ipod|\bios\b|crios|fxios/i.test(s)) os = "iOS";
    else if (/android/i.test(s)) os = "Android";
    else if (/windows/i.test(s)) os = "Windows";
    else if (/mac os x|macintosh/i.test(s)) os = "macOS";
    else if (/linux/i.test(s)) os = "Linux";

    let browser = "Other";
    if (/edg\//i.test(s)) browser = "Edge";
    else if (/opr\/|opera/i.test(s)) browser = "Opera";
    else if (/chrome|crios/i.test(s)) browser = "Chrome";
    else if (/firefox|fxios/i.test(s)) browser = "Firefox";
    else if (/safari/i.test(s)) browser = "Safari";

    return { isBot, deviceType, os, browser };
}

/**
 * Local in-memory sliding-window rate limiter (used in tests and as automatic fallback).
 */
const rateLimitStore = globalThis.__qrquickRateLimitV2 ?? new Map();
globalThis.__qrquickRateLimitV2 = rateLimitStore;

export function checkRateLimit(key, { limit = 30, windowMs = 60_000 } = {}) {
    const now = Date.now();
    const cutoff = now - windowMs;

    if (rateLimitStore.size > 2000) {
        for (const [k, entry] of rateLimitStore.entries()) {
            const keyCutoff = now - (entry.windowMs || 60_000);
            const active = entry.timestamps.filter((t) => t > keyCutoff);
            if (active.length === 0) rateLimitStore.delete(k);
            else rateLimitStore.set(k, { timestamps: active, windowMs: entry.windowMs });
        }
    }

    const prev = rateLimitStore.get(key);
    const existing = (prev?.timestamps ?? []).filter((t) => t > cutoff);
    if (existing.length >= limit) {
        const retryAfterSec = Math.max(1, Math.ceil((existing[0] + windowMs - now) / 1000));
        return { allowed: false, remaining: 0, retryAfterSec, backend: "memory" };
    }

    existing.push(now);
    rateLimitStore.set(key, { timestamps: existing, windowMs });
    return { allowed: true, remaining: limit - existing.length, retryAfterSec: 0, backend: "memory" };
}

/**
 * Atomic PostgreSQL-backed distributed rate limiter & persistent quota counter.
 * Shared across all Vercel serverless instances via single atomic UPSERT.
 * Falls back cleanly to in-memory checkRateLimit when DATABASE_URL is absent or unreachable.
 */
export async function checkDistributedRateLimit(key, { limit = 30, windowMs = 60_000 } = {}) {
    const safeKey = String(key).slice(0, 180);
    if (!isDatabaseConfigured()) {
        return checkRateLimit(safeKey, { limit, windowMs });
    }

    try {
        const prisma = getPrisma();
        const now = new Date();
        const nextResetAt = new Date(now.getTime() + windowMs);

        // Opportunistic expired bucket cleanup (~2% of calls) to keep table compact
        if (Math.random() < 0.02) {
            prisma.rateLimitBucket
                .deleteMany({ where: { resetAt: { lt: now } } })
                .catch(() => {});
        }

        const rows = await prisma.$queryRaw`
            INSERT INTO "RateLimitBucket" ("key", "count", "windowMs", "resetAt", "updatedAt")
            VALUES (${safeKey}, 1, ${windowMs}, ${nextResetAt}, ${now})
            ON CONFLICT ("key") DO UPDATE SET
                "count" = CASE
                    WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1
                    ELSE "RateLimitBucket"."count" + 1
                END,
                "windowMs" = ${windowMs},
                "resetAt" = CASE
                    WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${nextResetAt}
                    ELSE "RateLimitBucket"."resetAt"
                END,
                "updatedAt" = ${now}
            RETURNING "count", "resetAt"
        `;

        const row = Array.isArray(rows) ? rows[0] : null;
        if (!row) {
            return checkRateLimit(safeKey, { limit, windowMs });
        }

        const count = Number(row.count || 0);
        const resetAtMs = new Date(row.resetAt).getTime();
        if (count > limit) {
            const retryAfterSec = Math.max(1, Math.ceil((resetAtMs - Date.now()) / 1000));
            return { allowed: false, remaining: 0, retryAfterSec, backend: "postgres" };
        }

        return {
            allowed: true,
            remaining: Math.max(0, limit - count),
            retryAfterSec: 0,
            backend: "postgres",
        };
    } catch {
        return checkRateLimit(safeKey, { limit, windowMs });
    }
}

/**
 * Reads current remaining quota for a distributed bucket without incrementing it.
 */
export async function getDistributedQuotaRemaining(key, limit) {
    const safeKey = String(key).slice(0, 180);
    if (!isDatabaseConfigured()) {
        const prev = rateLimitStore.get(safeKey);
        if (!prev) return limit;
        const cutoff = Date.now() - (prev.windowMs || 24 * 60 * 60 * 1000);
        const active = prev.timestamps.filter((t) => t > cutoff).length;
        return Math.max(0, limit - active);
    }

    try {
        const prisma = getPrisma();
        const bucket = await prisma.rateLimitBucket.findUnique({
            where: { key: safeKey },
            select: { count: true, resetAt: true },
        });
        if (!bucket || bucket.resetAt <= new Date()) {
            return limit;
        }
        return Math.max(0, limit - bucket.count);
    } catch {
        return limit;
    }
}

export function isJsonContentType(headers) {
    const ct = (headers.get("content-type") || "").toLowerCase();
    return ct.startsWith("application/json");
}
