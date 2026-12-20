import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import {
    AI_BURST_LIMIT_PER_MIN,
    AI_DAILY_LIMIT_PER_ACCOUNT,
    getAiDailyQuotaRemaining,
    isGeminiConfigured,
} from "@/lib/gemini";

export async function GET(request) {
    const session = await getServerSession(request.headers);
    const userId = session?.user?.id || null;
    const remainingToday = userId ? await getAiDailyQuotaRemaining(userId) : null;

    return NextResponse.json(
        {
            configured: isGeminiConfigured(),
            authenticated: Boolean(userId),
            engine: "QRQuick AI",
            quotaBackend: "postgres",
            remainingToday,
            limits: {
                perMinute: AI_BURST_LIMIT_PER_MIN,
                perDay: AI_DAILY_LIMIT_PER_ACCOUNT,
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
