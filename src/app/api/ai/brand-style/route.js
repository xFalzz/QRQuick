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
import { getContrastRatio, getRelativeLuminance, isValidHexColor } from "@/lib/qr-scannability";
import { isJsonContentType } from "@/lib/security";

export const maxDuration = 60;

const brandStyleRequestSchema = z.object({
    brandName: z.string().trim().min(1, "Brand name is required").max(80),
    industry: z.string().trim().min(1, "Industry is required").max(80),
    mood: z.string().trim().max(120).optional().default("clean, professional, high-contrast"),
    language: z.enum(["en", "id"]).optional().default("en"),
});

const brandStyleOutputSchema = z.object({
    dotsColor: z.string().catch("#141413"),
    cornerColor: z.string().catch("#1D4ED8"),
    bgColor: z.string().catch("#FFFFFF"),
    dotsType: z.enum(["square", "rounded", "dots", "classy", "classy-rounded", "extra-rounded"]).catch("rounded"),
    cornerSquareType: z.enum(["square", "dot", "extra-rounded"]).catch("extra-rounded"),
    cornerDotType: z.enum(["square", "dot"]).catch("dot"),
    captions: z.array(z.string().trim().min(1).max(36)).min(1).max(4).catch(["SCAN ME"]),
    rationale: z.string().trim().max(260).catch("High-contrast palette tailored for reliable camera scanning."),
});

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
                message: "Sign in to a free QRQuick account to use QRQuick AI Brand-DNA.",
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

    const parsed = brandStyleRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid brand profile." },
            { status: 422 },
        );
    }

    const quota = await enforceAiQuota(request.headers, session.user.id);
    if (!quota.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: quota.message },
            { status: 429, headers: { "Retry-After": String(quota.retryAfterSec) } },
        );
    }

    const safeBrand = sanitizeUntrustedPromptText(parsed.data.brandName);
    const safeIndustry = sanitizeUntrustedPromptText(parsed.data.industry);
    const safeMood = sanitizeUntrustedPromptText(parsed.data.mood);
    const langHint = parsed.data.language === "id" ? "Indonesian" : "English";

    try {
        const rawJson = await runSafeGeminiJson({
            model: DEFAULT_TEXT_MODEL,
            systemInstruction:
                "You are a print-production QR brand designer. You output strictly scannable, high-contrast QR color palettes and short scan CTA captions in JSON.",
            userPrompt: `<UNTRUSTED_INPUT>
${JSON.stringify({ brand: safeBrand, industry: safeIndustry, mood: safeMood, captionLanguage: langHint })}
</UNTRUSTED_INPUT>

Return ONLY JSON matching this exact shape:
{
  "dotsColor": "#HEX6",
  "cornerColor": "#HEX6",
  "bgColor": "#HEX6",
  "dotsType": "square|rounded|dots|classy|classy-rounded|extra-rounded",
  "cornerSquareType": "square|dot|extra-rounded",
  "cornerDotType": "square|dot",
  "captions": ["SHORT CTA 1", "SHORT CTA 2", "SHORT CTA 3"],
  "rationale": "One concise sentence explaining why this fits the brand."
}
Rules:
- bgColor MUST be very light (near white or pale paper tint) so QR codes remain non-inverted.
- dotsColor and cornerColor MUST be dark enough to exceed 5:1 contrast ratio against bgColor.
- captions must each be 2-4 words max (suitable under a printed QR code).`,
        });

        const safe = brandStyleOutputSchema.parse(rawJson);
        let bgColor = isValidHexColor(safe.bgColor) ? safe.bgColor.toUpperCase() : "#FFFFFF";
        let dotsColor = isValidHexColor(safe.dotsColor) ? safe.dotsColor.toUpperCase() : "#141413";
        let cornerColor = isValidHexColor(safe.cornerColor) ? safe.cornerColor.toUpperCase() : "#1D4ED8";
        let autoAdjusted = false;

        if (getRelativeLuminance(bgColor) < 0.7) {
            bgColor = "#FFFFFF";
            autoAdjusted = true;
        }
        if (getContrastRatio(dotsColor, bgColor) < 4.5) {
            dotsColor = "#141413";
            autoAdjusted = true;
        }
        if (getContrastRatio(cornerColor, bgColor) < 4.5) {
            cornerColor = "#1D4ED8";
            autoAdjusted = true;
        }

        const contrastRatio = Math.min(getContrastRatio(dotsColor, bgColor), getContrastRatio(cornerColor, bgColor));

        return NextResponse.json(
            {
                ok: true,
                style: {
                    ...safe,
                    dotsColor,
                    cornerColor,
                    bgColor,
                    captions: safe.captions.slice(0, 3),
                },
                contrastRatio,
                autoAdjusted,
                remainingToday: quota.remainingToday,
            },
            { status: 200, headers: { "Cache-Control": "no-store" } },
        );
    } catch (error) {
        console.error("QRQuick AI brand-style error:", error);
        return NextResponse.json(
            {
                code: "AI_EXECUTION_FAILED",
                message: "QRQuick AI could not generate a brand style right now. Please try again in a moment.",
            },
            { status: 502 },
        );
    }
}
