import { NextResponse } from "next/server";
import { DEFAULT_TEXT_MODEL, DEFAULT_VISION_MODEL, isGeminiConfigured } from "@/lib/gemini";

export async function GET() {
    return NextResponse.json(
        {
            configured: isGeminiConfigured(),
            models: {
                text: DEFAULT_TEXT_MODEL,
                vision: DEFAULT_VISION_MODEL,
            },
            limits: {
                perMinute: 8,
                perDay: 40,
            },
        },
        {
            status: 200,
            headers: {
                "Cache-Control": "no-store",
            },
        },
    );
}
