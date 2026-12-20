import crypto from "node:crypto";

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

export function hashLinkPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(String(password), salt, 32).toString("hex");
    return `${salt}:${derived}`;
}

export function verifyLinkPassword(password, storedHash) {
    if (!password || !storedHash || !storedHash.includes(":")) return false;
    const [salt, expectedHex] = storedHash.split(":");
    if (!salt || !expectedHex) return false;
    const derived = crypto.scryptSync(String(password), salt, 32);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
}

export function hashDailyVisitor(ip, userAgent) {
    const day = new Date().toISOString().slice(0, 10);
    const salt = process.env.ANALYTICS_SALT || "qrquick-default-daily-salt";
    return crypto
        .createHash("sha256")
        .update(`${day}:${salt}:${ip || "unknown"}:${(userAgent || "").slice(0, 80)}`)
        .digest("hex");
}

export function getClientIp(headers) {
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
    if (/iphone|ipad|ipod|ios/i.test(s)) os = "iOS";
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

// Sliding-window in-memory rate limiter for serverless burst protection
const rateLimitStore = globalThis.__qrquickRateLimit ?? new Map();
globalThis.__qrquickRateLimit = rateLimitStore;

export function checkRateLimit(key, { limit = 30, windowMs = 60_000 } = {}) {
    const now = Date.now();
    const cutoff = now - windowMs;

    // Periodic cleanup to keep memory bounded
    if (rateLimitStore.size > 2000) {
        for (const [k, timestamps] of rateLimitStore.entries()) {
            const active = timestamps.filter((t) => t > cutoff);
            if (active.length === 0) rateLimitStore.delete(k);
            else rateLimitStore.set(k, active);
        }
    }

    const existing = (rateLimitStore.get(key) ?? []).filter((t) => t > cutoff);
    if (existing.length >= limit) {
        const retryAfterSec = Math.max(1, Math.ceil((existing[0] + windowMs - now) / 1000));
        return { allowed: false, remaining: 0, retryAfterSec };
    }

    existing.push(now);
    rateLimitStore.set(key, existing);
    return { allowed: true, remaining: limit - existing.length, retryAfterSec: 0 };
}
