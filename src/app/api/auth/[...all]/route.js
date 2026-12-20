import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/prisma";

export async function GET(request) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json(
            { code: "DATABASE_UNAVAILABLE", message: "Authentication database is not configured." },
            { status: 503 },
        );
    }
    const handler = toNextJsHandler(getAuth());
    return handler.GET(request);
}

export async function POST(request) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json(
            { code: "DATABASE_UNAVAILABLE", message: "Authentication database is not configured." },
            { status: 503 },
        );
    }
    const handler = toNextJsHandler(getAuth());
    return handler.POST(request);
}
