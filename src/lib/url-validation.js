const MAX_URL_LENGTH = 2048;

const RESERVED_SLUGS = new Set([
    "account",
    "api",
    "admin",
    "about",
    "ai",
    "app",
    "apps",
    "auth",
    "billing",
    "bio",
    "bulk",
    "dashboard",
    "developers",
    "docs",
    "favicon.ico",
    "health",
    "help",
    "history",
    "llms.txt",
    "login",
    "logout",
    "manifest.json",
    "opengraph-image",
    "p",
    "pricing",
    "privacy",
    "private",
    "public",
    "qr",
    "qris",
    "register",
    "report",
    "robots.txt",
    "scan",
    "security",
    "settings",
    "shorten",
    "sign-in",
    "sign-up",
    "signin",
    "signup",
    "sitemap.xml",
    "static",
    "status",
    "studio",
    "terms",
    "tools",
    "track",
    "tracking",
    "use-cases",
    "v",
    "_next",
]);

const PRIVATE_OR_INTERNAL_HOST_RE =
    /^(localhost|0\.0\.0\.0|127\.|10\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?|\[?fe80:|\[?fc00:|\[?fd00:|.*\.local$|.*\.internal$)/i;

const SELF_HOSTS = new Set(["qrquicks.vercel.app", "www.qrquicks.vercel.app"]);

export function getCanonicalBaseUrl() {
    const raw = process.env.NEXT_PUBLIC_APP_URL || "https://qrquicks.vercel.app";
    return raw.replace(/\/+$/, "");
}

export function normalizeUrlInput(raw, { allowImplicitHttps = false } = {}) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";

    if (allowImplicitHttps && !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
        if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/:?#].*)?$/.test(trimmed)) {
            return `https://${trimmed}`;
        }
    }
    return trimmed;
}

export function validateTargetUrl(raw, { allowImplicitHttps = false, blockedHosts = [] } = {}) {
    const normalized = normalizeUrlInput(raw, { allowImplicitHttps });
    if (!normalized) {
        return { valid: false, error: "URL is required." };
    }
    if (normalized.length > MAX_URL_LENGTH) {
        return { valid: false, error: `URL must be ${MAX_URL_LENGTH} characters or fewer.` };
    }

    let parsed;
    try {
        parsed = new URL(normalized);
    } catch {
        return { valid: false, error: "Enter a valid web address starting with https:// or http://." };
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { valid: false, error: "Only http:// and https:// links are allowed." };
    }

    const hostname = parsed.hostname.toLowerCase();
    if (!hostname || (!hostname.includes(".") && hostname !== "localhost")) {
        return { valid: false, error: "Enter a complete domain name (for example, example.com)." };
    }

    if (PRIVATE_OR_INTERNAL_HOST_RE.test(hostname)) {
        return { valid: false, error: "Local or private network URLs cannot be shortened." };
    }

    const allBlocked = new Set([...SELF_HOSTS, ...blockedHosts.map((h) => h.toLowerCase())]);
    try {
        const appHost = new URL(getCanonicalBaseUrl()).hostname.toLowerCase();
        allBlocked.add(appHost);
    } catch {
        // Ignore malformed env fallback
    }

    if (allBlocked.has(hostname)) {
        return { valid: false, error: "Shortening a QRQuick link again is not allowed." };
    }

    return { valid: true, url: parsed.toString() };
}

export function validateCustomSlug(raw) {
    if (raw === undefined || raw === null || raw === "") {
        return { valid: true, slug: null };
    }
    if (typeof raw !== "string") {
        return { valid: false, error: "Custom slug must be text." };
    }
    const slug = raw.trim();
    if (!/^[a-zA-Z0-9_-]{3,40}$/.test(slug)) {
        return {
            valid: false,
            error: "Custom alias must be 3-40 characters using letters, numbers, hyphens, or underscores.",
        };
    }
    if (RESERVED_SLUGS.has(slug.toLowerCase())) {
        return { valid: false, error: "That alias is reserved. Please choose another name." };
    }
    return { valid: true, slug };
}

export function isValidShortCodeParam(code) {
    return typeof code === "string" && /^[a-zA-Z0-9_-]{3,64}$/.test(code);
}

export function extractShortCodeFromInput(rawInput, currentOrigin = "") {
    if (typeof rawInput !== "string") {
        return { ok: false, reason: "empty" };
    }
    const trimmed = rawInput.trim();
    if (!trimmed) {
        return { ok: false, reason: "empty" };
    }

    // Direct slug or /slug lookup
    const bare = trimmed.replace(/^\/+/, "");
    if (!trimmed.includes("://") && !trimmed.includes(".") && isValidShortCodeParam(bare)) {
        return { ok: true, shortCode: bare, isExternalUrl: false };
    }

    // Full URL check using strict origin matching (never startsWith prefix check)
    let parsed;
    try {
        parsed = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
    } catch {
        return { ok: false, reason: "invalid_format" };
    }

    const allowedOrigins = new Set([
        "https://qrquicks.vercel.app",
        "https://www.qrquicks.vercel.app",
    ]);
    try {
        allowedOrigins.add(new URL(getCanonicalBaseUrl()).origin);
    } catch {
        // ignore
    }
    if (currentOrigin) {
        try {
            allowedOrigins.add(new URL(currentOrigin).origin);
        } catch {
            // ignore
        }
    }

    if (!allowedOrigins.has(parsed.origin)) {
        return {
            ok: false,
            reason: "external_domain",
            decodedData: trimmed,
        };
    }

    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length !== 1 || !isValidShortCodeParam(segments[0])) {
        return { ok: false, reason: "invalid_path", decodedData: trimmed };
    }

    return { ok: true, shortCode: segments[0], isExternalUrl: false };
}

export function appendUtmParams(baseUrl, utm = {}) {
    if (!baseUrl) return baseUrl;
    const hasAny = utm.source || utm.medium || utm.campaign;
    if (!hasAny) return baseUrl;

    try {
        const parsed = new URL(baseUrl);
        if (utm.source?.trim()) parsed.searchParams.set("utm_source", utm.source.trim());
        if (utm.medium?.trim()) parsed.searchParams.set("utm_medium", utm.medium.trim());
        if (utm.campaign?.trim()) parsed.searchParams.set("utm_campaign", utm.campaign.trim());
        return parsed.toString();
    } catch {
        return baseUrl;
    }
}
