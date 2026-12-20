import { after, NextResponse } from "next/server";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import {
    checkDistributedRateLimit,
    getClientIp,
    hashDailyVisitor,
    parseUserAgent,
    verifyLinkPassword,
} from "@/lib/security";
import { isValidShortCodeParam, validateTargetUrl } from "@/lib/url-validation";

function escapeHtml(value = "") {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function resolveRequestLang(request) {
    const cookieHeader = request.headers.get("cookie") || "";
    const match = cookieHeader.match(/(?:^|;\s*)qrquick_lang=(en|id)(?:;|$)/i);
    if (match) return match[1].toLowerCase();
    const accept = (request.headers.get("accept-language") || "").toLowerCase();
    if (accept.startsWith("id") || accept.includes(",id")) return "id";
    return "en";
}

function pickLang(lang, en, id) {
    return lang === "id" ? id : en;
}

function isSameOriginPost(request) {
    const fetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
        return false;
    }
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    if (origin && host) {
        // Privacy extensions or no-referrer policies can yield Origin: null on genuine same-origin POSTs;
        // allow Origin: null ONLY when browser-enforced Sec-Fetch-Site explicitly proves same-origin.
        if (origin.toLowerCase() === "null") {
            return fetchSite === "same-origin";
        }
        try {
            if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
                return false;
            }
        } catch {
            return false;
        }
    }
    return true;
}

function renderHtmlShell({
    status,
    title,
    bodyHtml,
    lang = "en",
    extraHead = "",
    referrerPolicy = "no-referrer",
}) {
    const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="referrer" content="${referrerPolicy}" />
  ${extraHead}
  <title>${escapeHtml(title)} | QRQuick</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      font-family: system-ui, -apple-system, sans-serif;
      background: light-dark(#F7F6F2, #0F1115);
      color: light-dark(#141413, #F3F4F6);
      padding: 1.5rem;
    }
    main {
      max-width: 28rem;
      width: 100%;
      background: light-dark(#FFFFFF, #171A21);
      border: 1px solid light-dark(#DDD9CE, #2E3545);
      border-radius: 0.75rem;
      padding: 2rem;
    }
    .center { text-align: center; }
    .code {
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 0.8125rem;
      font-weight: 600;
      color: light-dark(#1D4ED8, #60A5FA);
      margin-bottom: 0.5rem;
    }
    h1 { margin: 0 0 0.75rem; font-size: 1.5rem; line-height: 1.25; }
    p { margin: 0 0 1.25rem; line-height: 1.6; color: light-dark(#52524C, #B0B7C5); font-size: 0.9375rem; }
    label { display: block; font-size: 0.875rem; font-weight: 600; margin-bottom: 0.375rem; }
    input[type="password"] {
      width: 100%;
      min-height: 44px;
      padding: 0.625rem 0.875rem;
      border-radius: 0.5rem;
      border: 1px solid light-dark(#76736B, #8E97AB);
      background: light-dark(#FFFFFF, #0F1115);
      color: inherit;
      font-size: 1rem;
      margin-bottom: 1rem;
    }
    :focus-visible {
      outline: 2px solid light-dark(#1D4ED8, #60A5FA);
      outline-offset: 2px;
    }
    .err {
      background: light-dark(#FEF2F2, #3B1111);
      color: light-dark(#B91C1C, #F87171);
      border: 1px solid light-dark(#FECACA, #7F1D1D);
      padding: 0.625rem 0.75rem;
      border-radius: 0.5rem;
      font-size: 0.875rem;
      margin-bottom: 1rem;
    }
    a.btn, button.btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      width: 100%;
      background: #1D4ED8;
      color: #FFFFFF;
      border: 0;
      cursor: pointer;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.9375rem;
      padding: 0.75rem 1.25rem;
      border-radius: 0.5rem;
    }
    a.btn:hover, button.btn:hover { background: #1E40AF; }
    .sublink { display: inline-block; margin-top: 1rem; font-size: 0.8125rem; color: light-dark(#52524C, #B0B7C5); }
  </style>
</head>
<body>
  <main>${bodyHtml}</main>
</body>
</html>`;

    return new NextResponse(html, {
        status,
        headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "Referrer-Policy": referrerPolicy,
            "X-Robots-Tag": "noindex, nofollow",
        },
    });
}

function renderStatusHtml({ status, title, message, lang = "en" }) {
    return renderHtmlShell({
        status,
        title: `${status} | ${title}`,
        lang,
        bodyHtml: `<div class="center">
  <div class="code">HTTP ${status}</div>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(message)}</p>
  <a class="btn" href="/">${escapeHtml(pickLang(lang, "Back to QRQuick", "Kembali ke QRQuick"))}</a>
</div>`,
    });
}

function renderPasswordGateHtml({ shortLink, label, errorMessage = "", status = 200, lang = "en" }) {
    const safeSlug = escapeHtml(shortLink);
    const heading = label
        ? pickLang(lang, `Unlock "${label}"`, `Buka "${label}"`)
        : pickLang(lang, "Password-protected link", "Link dilindungi kata sandi");
    const errBlock = errorMessage ? `<div class="err" role="alert">${escapeHtml(errorMessage)}</div>` : "";
    return renderHtmlShell({
        status,
        title: pickLang(lang, "Protected Link", "Link Terkunci"),
        lang,
        referrerPolicy: "same-origin",
        bodyHtml: `<div>
  <div class="code">QRQuick · /${safeSlug}</div>
  <h1>${escapeHtml(heading)}</h1>
  <p>${escapeHtml(pickLang(lang, "Enter the password provided by the link creator to continue to the destination.", "Masukkan kata sandi dari pembuat link untuk melanjutkan ke halaman tujuan."))}</p>
  ${errBlock}
  <form method="POST" action="/${encodeURIComponent(shortLink)}">
    <label for="link-password">${escapeHtml(pickLang(lang, "Link password", "Kata sandi link"))}</label>
    <input id="link-password" name="password" type="password" maxlength="128" required autocomplete="current-password" autofocus />
    <button type="submit" class="btn">${escapeHtml(pickLang(lang, "Unlock & Continue", "Buka & Lanjutkan"))}</button>
  </form>
  <a class="sublink" href="/report">${escapeHtml(pickLang(lang, "Report suspicious link", "Laporkan link mencurigakan"))}</a>
</div>`,
    });
}

/**
 * CSP-safe handoff for POST password unlock: avoids form-action 'self' blocking 303 redirects
 * to external destinations in Chromium & WebKit while still redirecting automatically with zero JS.
 */
function renderUnlockedHandoffHtml({ targetUrl, lang = "en" }) {
    const safeHref = escapeHtml(targetUrl);
    return renderHtmlShell({
        status: 200,
        title: pickLang(lang, "Redirecting...", "Mengalihkan..."),
        lang,
        extraHead: `<meta http-equiv="refresh" content="0;url=${safeHref}" />`,
        bodyHtml: `<div class="center">
  <div class="code">QRQuick · ${escapeHtml(pickLang(lang, "Unlocked", "Terbuka"))}</div>
  <h1>${escapeHtml(pickLang(lang, "Opening destination...", "Membuka halaman tujuan..."))}</h1>
  <p>${escapeHtml(pickLang(lang, "If your browser does not redirect automatically within a second, click the button below.", "Jika browser tidak otomatis mengalihkan dalam satu detik, klik tombol di bawah."))}</p>
  <a class="btn" href="${safeHref}" rel="noopener noreferrer">${escapeHtml(pickLang(lang, "Continue to Destination", "Lanjut ke Halaman Tujuan"))}</a>
</div>`,
    });
}

function checkAvailability(link, lang) {
    if (!link) {
        return renderStatusHtml({
            status: 404,
            title: pickLang(lang, "Link not found", "Link tidak ditemukan"),
            message: pickLang(
                lang,
                "This QRQuick short link does not exist or was deleted by its creator.",
                "Short link QRQuick ini tidak ditemukan atau sudah dihapus oleh pembuatnya.",
            ),
            lang,
        });
    }

    if (!link.isActive) {
        return renderStatusHtml({
            status: 410,
            title: pickLang(lang, "Link paused", "Link sedang dijeda"),
            message: pickLang(
                lang,
                "The creator of this QR code has temporarily paused redirection.",
                "Pembuat QR code ini sedang menjeda pengalihan untuk sementara.",
            ),
            lang,
        });
    }

    if (link.expiresAt && link.expiresAt <= new Date()) {
        return renderStatusHtml({
            status: 410,
            title: pickLang(lang, "Link expired", "Link kedaluwarsa"),
            message: pickLang(
                lang,
                "This dynamic QR code has reached its scheduled expiration date.",
                "QR code dinamis ini telah mencapai batas waktu kedaluwarsanya.",
            ),
            lang,
        });
    }

    if (link.maxClicks !== null && link.clicks >= link.maxClicks) {
        return renderStatusHtml({
            status: 410,
            title: pickLang(lang, "Scan limit reached", "Batas klik tercapai"),
            message: pickLang(
                lang,
                "This dynamic link has reached the maximum number of clicks allowed by its creator.",
                "Link dinamis ini telah mencapai batas jumlah klik maksimal yang ditetapkan pembuatnya.",
            ),
            lang,
        });
    }

    return null;
}

async function resolveAndRedirect(request, link, { isPostUnlock = false, lang = "en" } = {}) {
    const ua = request.headers.get("user-agent") || "";
    const purpose = (request.headers.get("purpose") || request.headers.get("sec-purpose") || "").toLowerCase();
    const isPrefetch = purpose.includes("prefetch");

    // Never burn a capped link's click budget on speculative browser prefetches
    if (link.maxClicks !== null && isPrefetch) {
        return new NextResponse(null, {
            status: 204,
            headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
        });
    }

    const uaInfo = parseUserAgent(ua);

    // Smart Device Routing (iOS -> iosUrl, Android -> androidUrl, fallback -> longLink)
    let rawDestination = link.longLink;
    if (uaInfo.os === "iOS" && link.iosUrl) {
        rawDestination = link.iosUrl;
    } else if (uaInfo.os === "Android" && link.androidUrl) {
        rawDestination = link.androidUrl;
    }

    const safeUrl = validateTargetUrl(rawDestination);
    if (!safeUrl.valid) {
        return renderStatusHtml({
            status: 400,
            title: pickLang(lang, "Blocked destination", "Tujuan diblokir"),
            message: pickLang(
                lang,
                "This link destination failed safety validation and cannot be opened.",
                "Tujuan link ini tidak lolos validasi keamanan dan tidak dapat dibuka.",
            ),
            lang,
        });
    }

    // Atomic click slot claim BEFORE redirecting when maxClicks is configured (prevents TOCTOU & UA bypass)
    const claimedClickAtomically = link.maxClicks !== null;
    if (claimedClickAtomically) {
        const claimed = await getPrisma().link.updateMany({
            where: {
                id: link.id,
                isActive: true,
                clicks: { lt: link.maxClicks },
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            data: { clicks: { increment: 1 } },
        });
        if (claimed.count === 0) {
            return renderStatusHtml({
                status: 410,
                title: pickLang(lang, "Scan limit reached", "Batas klik tercapai"),
                message: pickLang(
                    lang,
                    "This dynamic link has reached the maximum number of clicks allowed by its creator.",
                    "Link dinamis ini telah mencapai batas jumlah klik maksimal yang ditetapkan pembuatnya.",
                ),
                lang,
            });
        }
    }

    const shouldTrack = !uaInfo.isBot && !isPrefetch;
    if (shouldTrack) {
        const ip = getClientIp(request.headers);
        const country = request.headers.get("x-vercel-ip-country")?.slice(0, 8) || null;
        const cityRaw = request.headers.get("x-vercel-ip-city");
        let city = null;
        if (cityRaw) {
            try {
                city = decodeURIComponent(cityRaw).slice(0, 100);
            } catch {
                city = cityRaw.slice(0, 100);
            }
        }
        const referrer = request.headers.get("referer")?.slice(0, 255) || null;
        const visitorHash = hashDailyVisitor(ip, ua);

        after(async () => {
            try {
                const db = getPrisma();
                const ops = [];
                if (!claimedClickAtomically) {
                    ops.push(
                        db.link.update({
                            where: { id: link.id },
                            data: { clicks: { increment: 1 } },
                        }),
                    );
                }
                ops.push(
                    db.scanEvent.create({
                        data: {
                            linkId: link.id,
                            country,
                            city,
                            deviceType: uaInfo.deviceType,
                            os: uaInfo.os,
                            browser: uaInfo.browser,
                            referrer,
                            visitorHash,
                        },
                    }),
                );
                await db.$transaction(ops);
            } catch (err) {
                console.error("Non-blocking scan tracking error:", err);
            }
        });
    }

    if (isPostUnlock) {
        return renderUnlockedHandoffHtml({ targetUrl: safeUrl.url, lang });
    }

    return NextResponse.redirect(safeUrl.url, {
        status: 307,
        headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
            "Referrer-Policy": "no-referrer",
            "X-Robots-Tag": "noindex, nofollow",
        },
    });
}

async function fetchLinkForRedirect(id) {
    const prisma = getPrisma();
    return prisma.link.findUnique({
        where: { shortLink: id },
        select: {
            id: true,
            shortLink: true,
            longLink: true,
            iosUrl: true,
            androidUrl: true,
            clicks: true,
            maxClicks: true,
            passwordHash: true,
            label: true,
            isActive: true,
            expiresAt: true,
        },
    });
}

export async function GET(request, context) {
    const lang = resolveRequestLang(request);
    const { id } = await context.params;
    if (!isValidShortCodeParam(id)) {
        return renderStatusHtml({
            status: 404,
            title: pickLang(lang, "Link not found", "Link tidak ditemukan"),
            message: pickLang(lang, "This QRQuick short link does not exist or has an invalid code.", "Short link QRQuick ini tidak ada atau format kodenya tidak valid."),
            lang,
        });
    }

    if (!isDatabaseConfigured()) {
        return renderStatusHtml({
            status: 503,
            title: pickLang(lang, "Service temporarily unavailable", "Layanan sementara tidak tersedia"),
            message: pickLang(lang, "Dynamic link lookup is temporarily offline. Please try again shortly.", "Layanan pencarian link dinamis sedang offline sementara. Silakan coba lagi sebentar lagi."),
            lang,
        });
    }

    try {
        const link = await fetchLinkForRedirect(id);
        const blockedResponse = checkAvailability(link, lang);
        if (blockedResponse) return blockedResponse;

        if (link.passwordHash) {
            return renderPasswordGateHtml({ shortLink: link.shortLink, label: link.label, status: 200, lang });
        }

        return await resolveAndRedirect(request, link, { isPostUnlock: false, lang });
    } catch (error) {
        console.error("Redirect handler error:", error);
        return renderStatusHtml({
            status: 500,
            title: pickLang(lang, "Redirect error", "Gagal mengalihkan"),
            message: pickLang(lang, "Something went wrong while resolving this QR code. Please try again.", "Terjadi kendala saat memproses QR code ini. Silakan coba kembali."),
            lang,
        });
    }
}

export async function POST(request, context) {
    const lang = resolveRequestLang(request);
    const { id } = await context.params;
    if (!isValidShortCodeParam(id)) {
        return renderStatusHtml({
            status: 404,
            title: pickLang(lang, "Link not found", "Link tidak ditemukan"),
            message: pickLang(lang, "This QRQuick short link does not exist or has an invalid code.", "Short link QRQuick ini tidak ada atau format kodenya tidak valid."),
            lang,
        });
    }

    if (!isSameOriginPost(request)) {
        return renderStatusHtml({
            status: 403,
            title: pickLang(lang, "Cross-site submission blocked", "Pengiriman lintas situs diblokir"),
            message: pickLang(lang, "Please submit the link password directly from the QRQuick unlock page.", "Harap kirim kata sandi link langsung dari halaman pembuka QRQuick."),
            lang,
        });
    }

    const ip = getClientIp(request.headers);
    const rate = await checkDistributedRateLimit(`unlock:${id}:${ip}`, { limit: 10, windowMs: 5 * 60_000 });
    if (!rate.allowed) {
        return renderStatusHtml({
            status: 429,
            title: pickLang(lang, "Too many attempts", "Terlalu banyak percobaan"),
            message: pickLang(lang, "Too many password attempts. Please wait a few minutes and try again.", "Terlalu banyak percobaan kata sandi. Tunggu beberapa menit lalu coba lagi."),
            lang,
        });
    }

    if (!isDatabaseConfigured()) {
        return renderStatusHtml({
            status: 503,
            title: pickLang(lang, "Service temporarily unavailable", "Layanan sementara tidak tersedia"),
            message: pickLang(lang, "Dynamic link lookup is temporarily offline.", "Layanan pencarian link dinamis sedang offline sementara."),
            lang,
        });
    }

    try {
        const link = await fetchLinkForRedirect(id);
        const blockedResponse = checkAvailability(link, lang);
        if (blockedResponse) return blockedResponse;

        if (!link.passwordHash) {
            return await resolveAndRedirect(request, link, { isPostUnlock: true, lang });
        }

        let formData;
        try {
            formData = await request.formData();
        } catch {
            return renderStatusHtml({
                status: 400,
                title: pickLang(lang, "Invalid submission", "Permintaan tidak valid"),
                message: pickLang(lang, "Malformed form payload. Please retry from the unlock form.", "Format formulir tidak valid. Silakan coba lagi dari halaman pembuka."),
                lang,
            });
        }

        const password = String(formData.get("password") || "");
        if (!password || password.length > 128 || !(await verifyLinkPassword(password, link.passwordHash))) {
            return renderPasswordGateHtml({
                shortLink: link.shortLink,
                label: link.label,
                errorMessage: pickLang(lang, "Incorrect password. Please check and try again.", "Kata sandi salah. Periksa kembali dan coba lagi."),
                status: 401,
                lang,
            });
        }

        return await resolveAndRedirect(request, link, { isPostUnlock: true, lang });
    } catch (error) {
        console.error("Password unlock error:", error);
        return renderStatusHtml({
            status: 500,
            title: pickLang(lang, "Unlock error", "Gagal membuka link"),
            message: pickLang(lang, "Unable to verify password right now. Please try again.", "Tidak dapat memverifikasi kata sandi saat ini. Silakan coba lagi."),
            lang,
        });
    }
}
