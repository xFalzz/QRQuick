import crypto from "node:crypto";
import { promisify } from "node:util";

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
        // Derive an ephemeral per-boot random salt rather than using a known static string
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
 * Sliding-window per-bucket rate limiter.
 * Stores each key's own windowMs so pruning never truncates long-window buckets (e.g. 24h AI quota).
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
        return { allowed: false, remaining: 0, retryAfterSec };
    }

    existing.push(now);
    rateLimitStore.set(key, { timestamps: existing, windowMs });
    return { allowed: true, remaining: limit - existing.length, retryAfterSec: 0 };
}

export function isJsonContentType(headers) {
    const ct = (headers.get("content-type") || "").toLowerCase();
    return ct.startsWith("application/json");
}
