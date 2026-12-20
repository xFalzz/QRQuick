import { NextResponse } from "next/server";
import { getServerSession, isAdminUser } from "@/lib/auth";
import { captureServerError } from "@/lib/monitoring";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { extractShortCodeFromInput } from "@/lib/url-validation";

export async function GET(request) {
    if (!isDatabaseConfigured()) {
        return NextResponse.json({ code: "DATABASE_UNAVAILABLE", message: "Database is offline." }, { status: 503 });
    }

    const session = await getServerSession(request.headers);
    if (!session?.user?.id) {
        return NextResponse.json({ code: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
    }
    if (!isAdminUser(session.user)) {
        return NextResponse.json(
            { code: "FORBIDDEN", message: "Admin moderation privileges are required." },
            { status: 403 },
        );
    }

    const { searchParams } = new URL(request.url);
    const statusParam = (searchParams.get("status") || "open").toLowerCase();
    const where = ["open", "resolved", "dismissed"].includes(statusParam) ? { status: statusParam } : {};

    try {
        const prisma = getPrisma();
        const [reports, countsRaw, auditLogs] = await Promise.all([
            prisma.abuseReport.findMany({
                where,
                orderBy: { createdAt: "desc" },
                take: 100,
            }),
            prisma.abuseReport.groupBy({
                by: ["status"],
                _count: { _all: true },
            }),
            prisma.auditLog.findMany({
                orderBy: { createdAt: "desc" },
                take: 25,
                include: {
                    actor: {
                        select: { name: true, email: true },
                    },
                },
            }),
        ]);

        // Resolve matching Link status for each report
        const slugCandidates = new Set();
        const reportResolvedSlug = new Map();
        for (const r of reports) {
            let slug = r.shortLink || null;
            if (!slug && r.targetUrl) {
                const extracted = extractShortCodeFromInput(r.targetUrl);
                if (extracted.ok) slug = extracted.shortCode;
            }
            if (slug) {
                slugCandidates.add(slug);
                reportResolvedSlug.set(r.id, slug);
            }
        }

        const matchedLinks =
            slugCandidates.size > 0
                ? await prisma.link.findMany({
                      where: { shortLink: { in: Array.from(slugCandidates) } },
                      select: {
                          id: true,
                          shortLink: true,
                          longLink: true,
                          isActive: true,
                          clicks: true,
                      },
                  })
                : [];
        const linkBySlug = new Map(matchedLinks.map((l) => [l.shortLink, l]));

        const counts = { open: 0, resolved: 0, dismissed: 0, total: 0 };
        for (const row of countsRaw) {
            if (row.status in counts) counts[row.status] = row._count._all;
            counts.total += row._count._all;
        }

        const enrichedReports = reports.map((r) => {
            const slug = reportResolvedSlug.get(r.id) || null;
            return {
                ...r,
                resolvedSlug: slug,
                matchedLink: slug ? linkBySlug.get(slug) || null : null,
            };
        });

        return NextResponse.json(
            {
                counts,
                reports: enrichedReports,
                auditLogs,
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } },
        );
    } catch (error) {
        captureServerError("api.admin.reports.get", error);
        return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to load moderation queue." }, { status: 500 });
    }
}
