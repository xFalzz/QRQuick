import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { isGeminiConfigured } from "@/lib/gemini";

export async function GET(request) {
    const session = await getServerSession(request.headers);
    return NextResponse.json(
        {
            configured: isGeminiConfigured(),
            authenticated: Boolean(session?.user?.id),
            engine: "QRQuick AI",
            limits: {
                perMinute: 8,
                perDay: 40,
            },
        },
        {
            status: 200,
            headers: {
                "Cache-Control": "private, no-store",
            },
        },
    );
}
