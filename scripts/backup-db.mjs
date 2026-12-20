import fs from "node:fs";
import path from "node:path";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

async function main() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString || connectionString.includes("placeholder:placeholder")) {
        console.error("[db:backup] DATABASE_URL is not configured.");
        process.exit(1);
    }

    const pool = new Pool({ connectionString, max: 2, connectionTimeoutMillis: 10_000 });
    const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

    try {
        const [
            users,
            workspaces,
            workspaceMembers,
            campaignFolders,
            links,
            scanEvents,
            abuseReports,
            planWaitlist,
            bioPages,
            apiKeys,
            auditLogs,
        ] = await Promise.all([
            prisma.user.findMany({
                select: {
                    id: true,
                    name: true,
                    email: true,
                    emailVerified: true,
                    plan: true,
                    role: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),
            prisma.workspace.findMany(),
            prisma.workspaceMember.findMany(),
            prisma.campaignFolder.findMany(),
            prisma.link.findMany({
                select: {
                    id: true,
                    shortLink: true,
                    longLink: true,
                    iosUrl: true,
                    androidUrl: true,
                    maxClicks: true,
                    clicks: true,
                    qrType: true,
                    label: true,
                    isActive: true,
                    expiresAt: true,
                    userId: true,
                    workspaceId: true,
                    folderId: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),
            prisma.scanEvent.findMany({ orderBy: { scannedAt: "desc" }, take: 50_000 }),
            prisma.abuseReport.findMany(),
            prisma.planWaitlist.findMany(),
            prisma.bioPage.findMany(),
            prisma.apiKey.findMany({
                select: {
                    id: true,
                    userId: true,
                    workspaceId: true,
                    name: true,
                    keyPrefix: true,
                    scopes: true,
                    lastUsedAt: true,
                    expiresAt: true,
                    revokedAt: true,
                    createdAt: true,
                },
            }),
            prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 10_000 }),
        ]);

        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
        const outDir = path.resolve(process.cwd(), "backups");
        fs.mkdirSync(outDir, { recursive: true });
        const outFile = path.join(outDir, `qrquick-backup-${timestamp}.json`);

        const snapshot = {
            version: "5.0.0",
            exportedAt: new Date().toISOString(),
            note: "Logical snapshot excluding raw secrets, session tokens, password hashes, and API key hashes.",
            counts: {
                users: users.length,
                workspaces: workspaces.length,
                workspaceMembers: workspaceMembers.length,
                campaignFolders: campaignFolders.length,
                links: links.length,
                scanEvents: scanEvents.length,
                abuseReports: abuseReports.length,
                planWaitlist: planWaitlist.length,
                bioPages: bioPages.length,
                apiKeys: apiKeys.length,
                auditLogs: auditLogs.length,
            },
            data: {
                users,
                workspaces,
                workspaceMembers,
                campaignFolders,
                links,
                scanEvents,
                abuseReports,
                planWaitlist,
                bioPages,
                apiKeys,
                auditLogs,
            },
        };

        fs.writeFileSync(outFile, JSON.stringify(snapshot, null, 2), "utf8");
        console.log(`[db:backup] Backup written to ${outFile}`);
        console.log("[db:backup] Table counts:", JSON.stringify(snapshot.counts));
    } finally {
        await prisma.$disconnect();
        await pool.end();
    }
}

main().catch((err) => {
    console.error("[db:backup] Failed:", err);
    process.exit(1);
});
