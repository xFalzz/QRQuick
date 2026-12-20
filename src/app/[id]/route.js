import { after, NextResponse } from "next/server";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { getClientIp, hashDailyVisitor, parseUserAgent } from "@/lib/security";
import { isValidShortCodeParam, validateTargetUrl } from "@/lib/url-validation";

function renderStatusHtml({ status, title, message }) {
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${status} | ${title} - QRQuick</title>
  <style>
    :root { color-scheme: light dark; }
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
      border: 1px solid light-dark(#E2E0D8, #2A303E);
      border-radius: 0.75rem;
      padding: 2rem;
      text-align: center;
    }
    .code {
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 0.875rem;
      font-weight: 600;
      color: light-dark(#1D4ED8, #60A5FA);
      margin-bottom: 0.5rem;
    }
    h1 { margin: 0 0 0.75rem; font-size: 1.5rem; }
    p { margin: 0 0 1.5rem; line-height: 1.6; color: light-dark(#52524C, #9CA3AF); }
    a {
      display: inline-block;
      background: #1D4ED8;
      color: #FFFFFF;
      text-decoration: none;
      font-weight: 600;
      padding: 0.75rem 1.25rem;
      border-radius: 0.5rem;
    }
    a:hover { background: #1E40AF; }
  </style>
</head>
<body>
  <main>
    <div class="code">HTTP ${status}</div>
    <h1>${title}</h1>
    <p>${message}</p>
    <a href="/">Back to QRQuick</a>
  </main>
</body>
</html>`;

    return new NextResponse(html, {
        status,
        headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
        },
    });
}

export async function GET(request, context) {
    const { id } = await context.params;
    if (!isValidShortCodeParam(id)) {
        return renderStatusHtml({
            status: 404,
            title: "Link not found",
            message: "This QRQuick short link does not exist or has an invalid code.",
        });
    }

    if (!isDatabaseConfigured()) {
        return renderStatusHtml({
            status: 503,
            title: "Service temporarily unavailable",
            message: "Dynamic link lookup is temporarily offline. Please try again shortly.",
        });
    }

    try {
        const prisma = getPrisma();
        const link = await prisma.link.findUnique({
            where: { shortLink: id },
            select: {
                id: true,
                longLink: true,
                isActive: true,
                expiresAt: true,
            },
        });

        if (!link) {
            return renderStatusHtml({
                status: 404,
                title: "Link not found",
                message: "This QRQuick short link does not exist or was deleted by its creator.",
            });
        }

        if (!link.isActive) {
            return renderStatusHtml({
                status: 410,
                title: "Link paused",
                message: "The creator of this QR code has temporarily paused redirection.",
            });
        }

        if (link.expiresAt && link.expiresAt <= new Date()) {
            return renderStatusHtml({
                status: 410,
                title: "Link expired",
                message: "This dynamic QR code has reached its scheduled expiration date.",
            });
        }

        const safeUrl = validateTargetUrl(link.longLink);
        if (!safeUrl.valid) {
            return renderStatusHtml({
                status: 400,
                title: "Blocked destination",
                message: "This link destination failed safety validation and cannot be opened.",
            });
        }

        const ua = request.headers.get("user-agent") || "";
        const purpose = (request.headers.get("purpose") || request.headers.get("sec-purpose") || "").toLowerCase();
        const uaInfo = parseUserAgent(ua);
        const shouldTrack = !uaInfo.isBot && !purpose.includes("prefetch");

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
                    await db.$transaction([
                        db.link.update({
                            where: { id: link.id },
                            data: { clicks: { increment: 1 } },
                        }),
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
                    ]);
                } catch (err) {
                    console.error("Non-blocking scan tracking error:", err);
                }
            });
        }

        return NextResponse.redirect(safeUrl.url, {
            status: 307,
            headers: {
                "Cache-Control": "no-store, no-cache, must-revalidate",
                "Referrer-Policy": "no-referrer",
                "X-Robots-Tag": "noindex, nofollow",
            },
        });
    } catch (error) {
        console.error("Redirect handler error:", error);
        return renderStatusHtml({
            status: 500,
            title: "Redirect error",
            message: "Something went wrong while resolving this QR code. Please try again.",
        });
    }
}
