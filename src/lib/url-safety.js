/**
 * Multi-layer Anti-Phishing & Malware URL Screening Engine.
 * Layer 1: Deterministic local screening (raw IP redirects, IDN homographs,
 *          brand impersonation + credential lures, Indonesian .apk scam patterns,
 *          and high-abuse disposable TLDs).
 * Layer 2: Optional Google Safe Browsing API v4 real-time threat lookup
 *          when GOOGLE_SAFE_BROWSING_API_KEY is configured on the server.
 */

const HIGH_ABUSE_TLDS = new Set([
    "tk",
    "ml",
    "ga",
    "cf",
    "gq",
    "zip",
    "mov",
    "top",
    "xyz",
    "click",
    "buzz",
    "icu",
    "cfd",
    "sbs",
    "rest",
    "quest",
]);

const BRAND_OFFICIAL_DOMAINS = {
    paypal: ["paypal.com", "paypal.me"],
    google: ["google.com", "google.co.id", "goo.gl", "googleapis.com", "youtube.com", "youtu.be"],
    apple: ["apple.com", "icloud.com"],
    microsoft: ["microsoft.com", "live.com", "office.com", "outlook.com", "azure.com"],
    facebook: ["facebook.com", "fb.com", "fb.me", "meta.com"],
    instagram: ["instagram.com", "instagr.am"],
    whatsapp: ["whatsapp.com", "wa.me"],
    bca: ["bca.co.id", "klikbca.com", "mybca.bca.co.id"],
    klikbca: ["klikbca.com", "bca.co.id"],
    mandiri: ["bankmandiri.co.id", "livin.bankmandiri.co.id"],
    brimo: ["bri.co.id", "ib.bri.co.id"],
    bni: ["bni.co.id"],
    dana: ["dana.id"],
    ovo: ["ovo.id"],
    gopay: ["gopay.co.id", "gojek.com"],
    shopee: ["shopee.co.id", "shopee.com", "shopeepay.co.id"],
    tokopedia: ["tokopedia.com", "tokopedia.link"],
    binance: ["binance.com", "binance.us"],
    coinbase: ["coinbase.com"],
    metamask: ["metamask.io"],
    pajak: ["pajak.go.id", "djponline.pajak.go.id"],
    bpjs: ["bpjs-kesehatan.go.id", "bpjsketenagakerjaan.go.id"],
    qrquick: ["qrquicks.vercel.app"],
};

const PROTECTED_BRANDS = Object.keys(BRAND_OFFICIAL_DOMAINS);

const PHISHING_LURE_RE =
    /(?:^|[-_./])(login|signin|sign-in|log-in|verify|verification|verifikasi|secure|security|update|account|akun|confirm|konfirmasi|wallet|claim|klaim|prize|hadiah|undian|blokir|suspend|otp|auth|recover|reset|banking|tarif|ebilling|e-tilang|tilang|kurir|resi)(?:$|[-_./])/i;

const APK_SCAM_RE = /(undangan|nikah|pernikahan|kurir|paket|resi|tilang|etilang|surat|tagihan|bank|bca|bri|mandiri|bni|pajak|bpjs|hadiah|promo|update)/i;

const DANGEROUS_EXT_RE = /\.(exe|scr|bat|cmd|msi|vbs|ps1|hta|pif|jar|com)$/i;
const IPV4_HOST_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

function pickMsg(lang, en, id) {
    return lang === "id" ? id : en;
}

function matchesOfficialDomain(hostname, officialList) {
    return officialList.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

export function isSafeBrowsingConfigured() {
    const key = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim();
    return Boolean(key && key.length > 10);
}

/**
 * Fast, synchronous local anti-phishing & malware heuristic screening.
 * Returns { safe: boolean, code?: string, reason?: string, category?: string }.
 */
export function screenUrlHeuristics(rawUrl, { lang = "en" } = {}) {
    let parsed;
    try {
        parsed = new URL(rawUrl);
    } catch {
        return {
            safe: false,
            code: "INVALID_URL",
            category: "malformed",
            reason: pickMsg(lang, "Malformed URL.", "Format URL tidak valid."),
        };
    }

    const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, "");
    const pathname = parsed.pathname.toLowerCase();
    const fullTarget = `${hostname}${pathname}${parsed.search.toLowerCase()}`;
    const labels = hostname.split(".");
    const tld = labels[labels.length - 1] || "";

    // 1. Block direct public IPv4 or IPv6 literals (major phishing & malware C2 vector)
    if (IPV4_HOST_RE.test(hostname) || hostname.startsWith("[")) {
        return {
            safe: false,
            code: "RAW_IP_BLOCKED",
            category: "phishing_infrastructure",
            reason: pickMsg(
                lang,
                "Direct IP-address URLs are blocked for safety. Use a registered domain name.",
                "URL alamat IP langsung diblokir demi keamanan. Gunakan nama domain terdaftar.",
            ),
        };
    }

    // 2. Block direct executable/script downloads
    if (DANGEROUS_EXT_RE.test(pathname)) {
        return {
            safe: false,
            code: "DANGEROUS_DOWNLOAD_BLOCKED",
            category: "malware",
            reason: pickMsg(
                lang,
                "Direct links to executable or script installers are blocked for user safety.",
                "Tautan langsung ke file eksekusi atau skrip berbahaya diblokir demi keamanan.",
            ),
        };
    }

    // 3. Block common .apk social-engineering scam links (e.g. fake wedding invitation / courier / banking APKs)
    if (pathname.endsWith(".apk") && (APK_SCAM_RE.test(fullTarget) || HIGH_ABUSE_TLDS.has(tld))) {
        return {
            safe: false,
            code: "SUSPICIOUS_APK_BLOCKED",
            category: "malware",
            reason: pickMsg(
                lang,
                "Suspicious direct APK download link was blocked by anti-malware screening.",
                "Tautan unduhan file APK mencurigakan diblokir oleh sistem anti-malware.",
            ),
        };
    }

    // 4. IDN Punycode homograph + phishing check
    const hasPunycode = labels.some((label) => label.startsWith("xn--"));
    if (hasPunycode && (PHISHING_LURE_RE.test(fullTarget) || HIGH_ABUSE_TLDS.has(tld))) {
        return {
            safe: false,
            code: "IDN_HOMOGRAPH_BLOCKED",
            category: "phishing",
            reason: pickMsg(
                lang,
                "Suspicious punycode/IDN domain with phishing keywords was blocked.",
                "Domain punycode/IDN mencurigakan dengan kata kunci phishing diblokir.",
            ),
        };
    }

    // 5. Protected brand impersonation on non-official domains
    const normalizedHost = hostname.replace(/[^a-z0-9.-]/g, "");
    const hasExcessiveSubdomains = labels.length >= 5;
    for (const brand of PROTECTED_BRANDS) {
        const officialDomains = BRAND_OFFICIAL_DOMAINS[brand];
        if (matchesOfficialDomain(hostname, officialDomains)) {
            continue;
        }
        const brandTokenRe = new RegExp(`(^|[.-])${brand}([.-]|$)`, "i");
        const brandInHost = brandTokenRe.test(normalizedHost) || (brand.length >= 5 && normalizedHost.includes(brand));
        if (!brandInHost) continue;

        const hasLure = PHISHING_LURE_RE.test(fullTarget);
        const onHighAbuseTld = HIGH_ABUSE_TLDS.has(tld);
        if (hasLure || onHighAbuseTld || hasExcessiveSubdomains || hasPunycode) {
            return {
                safe: false,
                code: "BRAND_IMPERSONATION_BLOCKED",
                category: "phishing",
                reason: pickMsg(
                    lang,
                    "This URL appears to impersonate a protected brand or financial service and was blocked.",
                    "URL ini terindikasi meniru merek atau layanan keuangan resmi dan diblokir demi keamanan.",
                ),
            };
        }
    }

    // 6. High-abuse disposable TLD combined with credential-harvesting lures
    if (HIGH_ABUSE_TLDS.has(tld) && PHISHING_LURE_RE.test(fullTarget) && labels.length >= 3) {
        return {
            safe: false,
            code: "PHISHING_HEURISTIC_BLOCKED",
            category: "phishing",
            reason: pickMsg(
                lang,
                "This URL matched high-risk phishing patterns and was blocked.",
                "URL ini cocok dengan pola phishing berisiko tinggi dan diblokir.",
            ),
        };
    }

    return { safe: true };
}

/**
 * Full async safety screening: local heuristics + optional Google Safe Browsing API v4 lookup.
 */
export async function screenUrlSafety(rawUrl, { checkSafeBrowsing = true, lang = "en" } = {}) {
    const local = screenUrlHeuristics(rawUrl, { lang });
    if (!local.safe) {
        return { ...local, source: "heuristics" };
    }

    if (!checkSafeBrowsing || !isSafeBrowsingConfigured()) {
        return { safe: true, source: "heuristics" };
    }

    try {
        const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY.trim();
        const endpoint = `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`;
        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                client: {
                    clientId: "qrquick-web",
                    clientVersion: "5.0.0",
                },
                threatInfo: {
                    threatTypes: [
                        "MALWARE",
                        "SOCIAL_ENGINEERING",
                        "UNWANTED_SOFTWARE",
                        "POTENTIALLY_HARMFUL_APPLICATION",
                    ],
                    platformTypes: ["ANY_PLATFORM"],
                    threatEntryTypes: ["URL"],
                    threatEntries: [{ url: rawUrl }],
                },
            }),
            signal: AbortSignal.timeout(3_500),
        });

        if (!response.ok) {
            return { safe: true, source: "safe_browsing_skipped" };
        }

        const data = await response.json();
        const matches = Array.isArray(data?.matches) ? data.matches : [];
        if (matches.length > 0) {
            const threatType = matches[0]?.threatType || "SOCIAL_ENGINEERING";
            return {
                safe: false,
                code: "SAFE_BROWSING_THREAT",
                category: threatType.toLowerCase(),
                source: "google_safe_browsing",
                reason: pickMsg(
                    lang,
                    "This destination URL is flagged as unsafe (phishing or malware) by Safe Browsing protection.",
                    "URL tujuan ini ditandai berbahaya (phishing atau malware) oleh sistem proteksi Safe Browsing.",
                ),
            };
        }

        return { safe: true, source: "google_safe_browsing" };
    } catch {
        // Fail open on transient upstream timeout so legitimate users are never locked out
        return { safe: true, source: "safe_browsing_timeout" };
    }
}
