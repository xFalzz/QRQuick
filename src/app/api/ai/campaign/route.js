import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import {
    DEFAULT_TEXT_MODEL,
    enforceAiQuota,
    isGeminiConfigured,
    runSafeGeminiJson,
    sanitizeUntrustedPromptText,
} from "@/lib/gemini";
import { isJsonContentType } from "@/lib/security";
import { validateCustomSlug, validateTargetUrl } from "@/lib/url-validation";

export const maxDuration = 60;

const campaignRequestSchema = z.object({
    baseUrl: z.string().trim().min(4, "Destination URL is required").max(1500),
    brief: z.string().trim().min(8, "Describe your campaign goal briefly (at least 8 characters).").max(500),
    language: z.enum(["en", "id"]).optional().default("en"),
});

const campaignOutputSchema = z.object({
    campaignName: z.string().trim().min(1).max(80).catch("qr-campaign"),
    items: z
        .array(
            z.object({
                channel: z.string().trim().min(1).max(48),
                alias: z.string().trim().min(3).max(36),
                utmSource: z.string().trim().min(1).max(40),
                utmMedium: z.string().trim().min(1).max(40),
                utmCampaign: z.string().trim().min(1).max(60),
                caption: z.string().trim().min(1).max(36),
            }),
        )
        .min(1)
        .max(6),
});

function slugifySafe(raw, fallback) {
    const cleaned = String(raw || "")
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 32);
    const check = validateCustomSlug(cleaned);
    if (check.valid && check.slug) return check.slug;
    return fallback;
}

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return NextResponse.json(
            { code: "UNSUPPORTED_MEDIA_TYPE", message: "Content-Type must be application/json." },
            { status: 415 },
        );
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json(
            {
                code: "AUTH_REQUIRED",
                message: "Sign in to a free QRQuick account to use QRQuick AI Campaign Planner.",
            },
            { status: 401, headers: { "Cache-Control": "no-store" } },
        );
    }

    if (!isGeminiConfigured()) {
        return NextResponse.json(
            {
                code: "AI_NOT_CONFIGURED",
                message: "QRQuick AI is currently in standby on this server. Please check back shortly.",
            },
            { status: 503 },
        );
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Request body must be valid JSON." }, { status: 400 });
    }

    const parsed = campaignRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid campaign brief." },
            { status: 422 },
        );
    }

    const requestHost = request.headers.get("host")?.split(":")[0];
    const urlCheck = validateTargetUrl(parsed.data.baseUrl, {
        allowImplicitHttps: true,
        blockedHosts: requestHost ? [requestHost] : [],
    });
    if (!urlCheck.valid) {
        return NextResponse.json({ code: "INVALID_URL", message: urlCheck.error }, { status: 422 });
    }

    const quota = await enforceAiQuota(request.headers, session.user.id);
    if (!quota.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: quota.message },
            { status: 429, headers: { "Retry-After": String(quota.retryAfterSec) } },
        );
    }

    const safeBrief = sanitizeUntrustedPromptText(parsed.data.brief);
    const langHint = parsed.data.language === "id" ? "Indonesian" : "English";

    try {
        const rawJson = await runSafeGeminiJson({
            model: DEFAULT_TEXT_MODEL,
            systemInstruction:
                "You are a growth marketing planner specializing in QR code and short-link UTM attribution. You return clean campaign drafts in JSON.",
            userPrompt: `<UNTRUSTED_INPUT>
${JSON.stringify({ campaignBrief: safeBrief, captionLanguage: langHint })}
</UNTRUSTED_INPUT>

Propose 3 to 5 distinct QR/short-link placements (e.g. table-tent, instagram-bio, flyer, packaging, email) and return ONLY JSON:
{
  "campaignName": "short-kebab-name",
  "items": [
    {
      "channel": "Human readable channel name",
      "alias": "short-clean-slug-3-to-28-chars",
      "utmSource": "lowercase_source",
      "utmMedium": "qr_or_social_or_print",
      "utmCampaign": "lowercase_campaign_slug",
      "caption": "2-4 word print CTA"
    }
  ]
}`,
        });

        const safe = campaignOutputSchema.parse(rawJson);

        // Build final destination URLs strictly on the server from the user's validated baseUrl
        const items = safe.items.slice(0, 5).map((item, idx) => {
            const cleanSource = item.utmSource.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 40) || "qrquick";
            const cleanMedium = item.utmMedium.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 40) || "qr";
            const cleanCampaign = item.utmCampaign.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 60) || "campaign";

            const target = new URL(urlCheck.url);
            target.searchParams.set("utm_source", cleanSource);
            target.searchParams.set("utm_medium", cleanMedium);
            target.searchParams.set("utm_campaign", cleanCampaign);

            return {
                channel: item.channel,
                alias: slugifySafe(item.alias, `camp-${idx + 1}-${Date.now().toString(36).slice(-4)}`),
                utmSource: cleanSource,
                utmMedium: cleanMedium,
                utmCampaign: cleanCampaign,
                caption: item.caption,
                destinationUrl: target.toString(),
            };
        });

        return NextResponse.json(
            {
                ok: true,
                draftOnly: true,
                campaignName: safe.campaignName,
                items,
                remainingToday: quota.remainingToday,
            },
            { status: 200, headers: { "Cache-Control": "no-store" } },
        );
    } catch (error) {
        console.error("QRQuick AI campaign planner error:", error);
        return NextResponse.json(
            {
                code: "AI_EXECUTION_FAILED",
                message: "QRQuick AI could not draft the campaign right now. Please try again in a moment.",
            },
            { status: 502 },
        );
    }
}
