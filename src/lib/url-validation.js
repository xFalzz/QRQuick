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
    "forgot-password",
    "health",
    "help",
    "history",
    "invite",
    "llms.txt",
    "login",
    "logout",
    "manifest.json",
    "offline",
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
    "reset-password",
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
    "u",
    "use-cases",
    "v",
    "_next",
]);

const PRIVATE_OR_INTERNAL_HOST_RE =
    /^((.+\.)?localhost$|0\.|127\.|10\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|169\.254\.|192\.168\.|198\.1[89]\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?::\]?$|\[?fe80:|\[?(fc|fd)[0-9a-f]{2}:|\[?::ffff:|.*\.local$|.*\.internal$)/i;

const SELF_HOSTS = new Set(["qrquicks.vercel.app", "www.qrquicks.vercel.app"]);

const ALLOWED_NEXT_PATH_RE =
    /^\/(dashboard|studio|shorten|track|bulk|qris|ai|bio|admin|invite|pricing|developers|tools|use-cases|about|security|privacy|terms|report)(\/|$|\?)/;

function msg(lang, en, id) {
    return lang === "id" ? id : en;
}

export function getCanonicalBaseUrl() {
    const raw = process.env.NEXT_PUBLIC_APP_URL || "https://qrquicks.vercel.app";
    return raw.replace(/\/+$/, "");
}

export function getSafeNextPath(raw) {
    if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
        return "/dashboard";
    }
    try {
        const parsed = new URL(raw, "https://qrquick.local");
        if (parsed.origin !== "https://qrquick.local") return "/dashboard";
        const normalized = `${parsed.pathname}${parsed.search}`;
        if (normalized.startsWith("/login") || normalized.startsWith("/register")) {
            return "/dashboard";
        }
        return ALLOWED_NEXT_PATH_RE.test(normalized) ? normalized : "/dashboard";
    } catch {
        return "/dashboard";
    }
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

export function validateTargetUrl(raw, { allowImplicitHttps = false, blockedHosts = [], lang = "en" } = {}) {
    const normalized = normalizeUrlInput(raw, { allowImplicitHttps });
    if (!normalized) {
        return { valid: false, error: msg(lang, "URL is required.", "URL wajib diisi.") };
    }
    if (normalized.length > MAX_URL_LENGTH) {
        return {
            valid: false,
            error: msg(
                lang,
                `URL must be ${MAX_URL_LENGTH} characters or fewer.`,
                `Panjang URL maksimal ${MAX_URL_LENGTH} karakter.`,
            ),
        };
    }

    let parsed;
    try {
        parsed = new URL(normalized);
    } catch {
        return {
            valid: false,
            error: msg(
                lang,
                "Enter a valid web address starting with https:// or http://.",
                "Masukkan alamat web yang valid diawali https:// atau http://.",
            ),
        };
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return {
            valid: false,
            error: msg(lang, "Only http:// and https:// links are allowed.", "Hanya tautan http:// dan https:// yang diizinkan."),
        };
    }

    if (parsed.username || parsed.password) {
        return {
            valid: false,
            error: msg(
                lang,
                "URLs with embedded username or password credentials are not allowed.",
                "URL yang memuat username atau kata sandi tertanam tidak diizinkan.",
            ),
        };
    }

    const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, "");
    if (!hostname || (!hostname.includes(".") && hostname !== "localhost")) {
        return {
            valid: false,
            error: msg(
                lang,
                "Enter a complete domain name (for example, example.com).",
                "Masukkan nama domain lengkap (contoh: tokoku.id).",
            ),
        };
    }

    if (PRIVATE_OR_INTERNAL_HOST_RE.test(hostname)) {
        return {
            valid: false,
            error: msg(
                lang,
                "Local or private network URLs cannot be shortened.",
                "URL jaringan lokal atau privat tidak dapat dipendekkan.",
            ),
        };
    }

    const allBlocked = new Set([
        ...SELF_HOSTS,
        ...blockedHosts.map((h) => String(h || "").toLowerCase().replace(/\.+$/, "")),
    ]);
    try {
        const appHost = new URL(getCanonicalBaseUrl()).hostname.toLowerCase().replace(/\.+$/, "");
        allBlocked.add(appHost);
    } catch {
        // Ignore malformed env fallback
    }

    if (allBlocked.has(hostname)) {
        return {
            valid: false,
            error: msg(
                lang,
                "Shortening a QRQuick link again is not allowed.",
                "Memperpendek ulang link QRQuick tidak diperbolehkan.",
            ),
        };
    }

    return { valid: true, url: parsed.toString() };
}

export function validateCustomSlug(raw, lang = "en") {
    if (raw === undefined || raw === null || raw === "") {
        return { valid: true, slug: null };
    }
    if (typeof raw !== "string") {
        return { valid: false, error: msg(lang, "Custom slug must be text.", "Alias kustom harus berupa teks.") };
    }
    const slug = raw.trim();
    if (!/^[a-zA-Z0-9_-]{3,40}$/.test(slug)) {
        return {
            valid: false,
            error: msg(
                lang,
                "Custom alias must be 3-40 characters using letters, numbers, hyphens, or underscores.",
                "Alias kustom harus 3-40 karakter berisi huruf, angka, tanda hubung, atau garis bawah.",
            ),
        };
    }
    if (RESERVED_SLUGS.has(slug.toLowerCase())) {
        return {
            valid: false,
            error: msg(lang, "That alias is reserved. Please choose another name.", "Alias tersebut dicadangkan sistem. Pilih nama lain."),
        };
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
