import { NextResponse } from "next/server";
import { z } from "zod";
import {
    DEFAULT_TEXT_MODEL,
    enforceAiQuota,
    isGeminiConfigured,
    runSafeGeminiJson,
} from "@/lib/gemini";
import { validateCustomSlug, validateTargetUrl } from "@/lib/url-validation";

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
    const quota = enforceAiQuota(request.headers, "ai:campaign");
    if (!quota.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: quota.message },
            { status: 429, headers: { "Retry-After": String(quota.retryAfterSec) } },
        );
    }

    if (!isGeminiConfigured()) {
        return NextResponse.json(
            {
                code: "AI_NOT_CONFIGURED",
                message:
                    "Gemini AI is not yet enabled on this server. Add GEMINI_API_KEY in server environment settings to unlock the Campaign Planner.",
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

    const langHint = parsed.data.language === "id" ? "Indonesian" : "English";

    try {
        const rawJson = await runSafeGeminiJson({
            model: DEFAULT_TEXT_MODEL,
            systemInstruction:
                "You are a growth marketing planner specializing in QR code and short-link UTM attribution. You return clean campaign drafts in JSON.",
            userPrompt: `<UNTRUSTED_INPUT>
Campaign brief: ${parsed.data.brief}
Caption language: ${langHint}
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
        // so AI output can never hijack or redirect to an untrusted host.
        const items = safe.items.slice(0, 5).map((item, idx) => {
            const target = new URL(urlCheck.url);
            target.searchParams.set("utm_source", item.utmSource.toLowerCase().replace(/[^a-z0-9_-]/g, "_"));
            target.searchParams.set("utm_medium", item.utmMedium.toLowerCase().replace(/[^a-z0-9_-]/g, "_"));
            target.searchParams.set("utm_campaign", item.utmCampaign.toLowerCase().replace(/[^a-z0-9_-]/g, "_"));

            return {
                channel: item.channel,
                alias: slugifySafe(item.alias, `camp-${idx + 1}-${Date.now().toString(36).slice(-4)}`),
                utmSource: item.utmSource,
                utmMedium: item.utmMedium,
                utmCampaign: item.utmCampaign,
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
            { status: 200 },
        );
    } catch (error) {
        console.error("Gemini campaign planner error:", error);
        return NextResponse.json(
            {
                code: "AI_EXECUTION_FAILED",
                message: "Unable to draft the campaign right now. Please try again in a moment.",
            },
            { status: 502 },
        );
    }
}
