import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

export async function GET() {
    let database = "not_configured";

    if (isDatabaseConfigured()) {
        try {
            const prisma = getPrisma();
            await prisma.$queryRaw`SELECT 1`;
            database = "connected";
        } catch (error) {
            console.error("Health check DB ping failed:", error);
            database = "error";
        }
    }

    const healthy = database !== "error";

    return NextResponse.json(
        {
            status: healthy ? "ok" : "degraded",
            database,
            aiConfigured: isGeminiConfigured(),
            timestamp: new Date().toISOString(),
        },
        {
            status: healthy ? 200 : 503,
            headers: {
                "Cache-Control": "no-store",
            },
        },
    );
}
