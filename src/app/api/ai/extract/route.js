import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import {
    DEFAULT_VISION_MODEL,
    enforceAiQuota,
    isGeminiConfigured,
    runSafeGeminiJson,
} from "@/lib/gemini";
import { isJsonContentType } from "@/lib/security";
import { validateTargetUrl } from "@/lib/url-validation";

export const maxDuration = 60;

// Keep under Vercel's 4.5 MB JSON body ceiling after base64 overhead (~33%)
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_CONTENT_LENGTH = 4_400_000;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

const extractRequestSchema = z.object({
    kind: z.enum(["vcard", "wifi", "event"]),
    mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]),
    imageBase64: z.string().min(32).max(4_300_000),
});

const vcardOutputSchema = z.object({
    firstName: z.string().max(80).catch(""),
    lastName: z.string().max(80).catch(""),
    organization: z.string().max(120).catch(""),
    title: z.string().max(120).catch(""),
    phone: z.string().max(40).catch(""),
    email: z.string().max(120).catch(""),
    website: z.string().max(300).catch(""),
    address: z.string().max(240).catch(""),
    note: z.string().max(200).catch(""),
});

const wifiOutputSchema = z.object({
    ssid: z.string().max(64).catch(""),
    password: z.string().max(128).catch(""),
    encryption: z.enum(["WPA", "WEP", "nopass"]).catch("WPA"),
    hidden: z.boolean().catch(false),
});

const eventOutputSchema = z.object({
    title: z.string().max(140).catch(""),
    start: z.string().max(40).catch(""),
    end: z.string().max(40).catch(""),
    location: z.string().max(200).catch(""),
    description: z.string().max(300).catch(""),
});

function verifyImageMagicBytes(buf, mimeType) {
    if (!buf || buf.length < 12 || buf.length > MAX_IMAGE_BYTES) return false;
    if (mimeType === "image/png") {
        return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mimeType === "image/jpeg") {
        return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mimeType === "image/webp") {
        return buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP";
    }
    return false;
}

const PROMPTS_BY_KIND = {
    vcard: {
        system: "You extract contact card details from a business card or contact photo into strict JSON.",
        user: `<UNTRUSTED_INPUT>
Extract contact details visible in this image and return ONLY JSON with exact keys:
{"firstName":"","lastName":"","organization":"","title":"","phone":"","email":"","website":"","address":"","note":""}
Use empty strings for fields not clearly readable. Never invent contact info.
</UNTRUSTED_INPUT>`,
        schema: vcardOutputSchema,
    },
    wifi: {
        system: "You extract WiFi network credentials from a router label or cafe WiFi sign into strict JSON.",
        user: `<UNTRUSTED_INPUT>
Extract the WiFi SSID, password, and security type visible in this image and return ONLY JSON with exact keys:
{"ssid":"","password":"","encryption":"WPA","hidden":false}
encryption must be "WPA", "WEP", or "nopass". Use empty string if unreadable. Never guess passwords.
</UNTRUSTED_INPUT>`,
        schema: wifiOutputSchema,
    },
    event: {
        system: "You extract calendar event details from an event poster, ticket, or invitation into strict JSON.",
        user: `<UNTRUSTED_INPUT>
Extract event details visible in this image and return ONLY JSON with exact keys:
{"title":"","start":"","end":"","location":"","description":""}
Format start and end as local ISO datetime "YYYY-MM-DDTHH:MM" if a date/time is visible, otherwise "".
</UNTRUSTED_INPUT>`,
        schema: eventOutputSchema,
    },
};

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
                message: "Sign in to a free QRQuick account to use QRQuick AI Vision.",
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

    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > MAX_CONTENT_LENGTH) {
        return NextResponse.json(
            { code: "PAYLOAD_TOO_LARGE", message: "Image payload is too large. Please upload an image under 3 MB." },
            { status: 413 },
        );
    }

    let rawBody;
    try {
        rawBody = await request.json();
    } catch {
        return NextResponse.json({ code: "INVALID_JSON", message: "Request body must be valid JSON." }, { status: 400 });
    }

    const parsed = extractRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
        return NextResponse.json(
            { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid image payload." },
            { status: 422 },
        );
    }

    const cleanBase64 = parsed.data.imageBase64
        .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "")
        .replace(/\s+/g, "");
    if (!BASE64_RE.test(cleanBase64)) {
        return NextResponse.json(
            { code: "INVALID_IMAGE_FILE", message: "Malformed base64 image data." },
            { status: 422 },
        );
    }

    const binary = Buffer.from(cleanBase64, "base64");
    if (!verifyImageMagicBytes(binary, parsed.data.mimeType)) {
        return NextResponse.json(
            {
                code: "INVALID_IMAGE_FILE",
                message: "Image failed binary verification or exceeds the 3 MB limit. Upload a valid PNG, JPEG, or WEBP.",
            },
            { status: 422 },
        );
    }

    // Enforce persistent per-account quota only after auth & payload validation pass
    const quota = await enforceAiQuota(request.headers, session.user.id);
    if (!quota.allowed) {
        return NextResponse.json(
            { code: "RATE_LIMITED", message: quota.message },
            { status: 429, headers: { "Retry-After": String(quota.retryAfterSec) } },
        );
    }

    const spec = PROMPTS_BY_KIND[parsed.data.kind];

    try {
        const rawJson = await runSafeGeminiJson({
            model: DEFAULT_VISION_MODEL,
            systemInstruction: spec.system,
            userPrompt: spec.user,
            imageBase64: cleanBase64,
            imageMimeType: parsed.data.mimeType,
        });

        const safeData = spec.schema.parse(rawJson);

        // Sanitize AI-extracted vCard website against javascript:/SSRF/newline injection
        if (parsed.data.kind === "vcard" && safeData.website) {
            const webCheck = validateTargetUrl(safeData.website, { allowImplicitHttps: true });
            safeData.website = webCheck.valid ? webCheck.url : "";
        }

        return NextResponse.json(
            {
                ok: true,
                kind: parsed.data.kind,
                data: safeData,
                remainingToday: quota.remainingToday,
            },
            { status: 200, headers: { "Cache-Control": "no-store" } },
        );
    } catch (error) {
        console.error("QRQuick AI extract error:", error);
        return NextResponse.json(
            {
                code: "AI_EXECUTION_FAILED",
                message: "QRQuick AI could not extract structured fields from this image. Try a sharper photo or enter details manually.",
            },
            { status: 502 },
        );
    }
}
