import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

const HEALTH_CACHE_TTL_MS = 5_000;

export async function GET() {
    const now = Date.now();
    const cached = globalThis.__qrquickHealthCache;
    if (cached && now - cached.at < HEALTH_CACHE_TTL_MS) {
        return NextResponse.json(cached.payload, {
            status: cached.status,
            headers: { "Cache-Control": "no-store" },
        });
    }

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
    const status = healthy ? 200 : 503;
    const payload = {
        status: healthy ? "ok" : "degraded",
        database,
        aiConfigured: isGeminiConfigured(),
        timestamp: new Date().toISOString(),
    };

    globalThis.__qrquickHealthCache = { at: now, status, payload };

    return NextResponse.json(payload, {
        status,
        headers: {
            "Cache-Control": "no-store",
        },
    });
}
