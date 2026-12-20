import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

export async function DELETE(request, context) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }
    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }

    const { id } = await context.params;
    if (!id) {
        return NextResponse.json({ code: "INVALID_ID", message: "API key id required." }, { status: 400 });
    }

    try {
        const updated = await getPrisma().apiKey.updateMany({
            where: { id, userId: session.user.id, revokedAt: null },
            data: { revokedAt: new Date() },
        });
        if (updated.count === 0) {
            return NextResponse.json({ code: "NOT_FOUND", message: "Active API key not found." }, { status: 404 });
        }
        return NextResponse.json({ revoked: true, id }, { status: 200 });
    } catch (error) {
        captureServerError("api.keys.delete", error, { keyId: id });
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to revoke API key." }, { status: 500 });
    }
}
