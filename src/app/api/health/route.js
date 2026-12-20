import { NextResponse } from "next/server";
import { isEmailDeliveryConfigured, isGoogleAuthConfigured } from "@/lib/auth";
import { isGeminiConfigured } from "@/lib/gemini";
import { isSentryConfigured } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { isSafeBrowsingConfigured } from "@/lib/url-safety";

const HEALTH_CACHE_TTL_MS = 5_000;
const PROCESS_STARTED_AT = Date.now();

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
    let dbLatencyMs = null;

    if (isDatabaseConfigured()) {
        const started = performance.now();
        try {
            const prisma = getPrisma();
            await prisma.$queryRaw`SELECT 1`;
            dbLatencyMs = Math.round(performance.now() - started);
            database = "connected";
        } catch (error) {
            console.error("Health check DB ping failed:", error);
            dbLatencyMs = Math.round(performance.now() - started);
            database = "error";
        }
    }

    const healthy = database !== "error";
    const status = healthy ? 200 : 503;
    const payload = {
        status: healthy ? "ok" : "degraded",
        version: "5.0.0",
        database,
        dbLatencyMs,
        distributedRateLimit: database === "connected" ? "postgres" : "memory_fallback",
        uptimeSec: Math.floor((now - PROCESS_STARTED_AT) / 1000),
        aiConfigured: isGeminiConfigured(),
        features: {
            emailDelivery: isEmailDeliveryConfigured(),
            googleOAuth: isGoogleAuthConfigured(),
            safeBrowsing: isSafeBrowsingConfigured(),
            sentryForwarding: isSentryConfigured(),
            hostedMcp: true,
            pwa: true,
        },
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
