import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis;

export function isDatabaseConfigured() {
    const url = process.env.DATABASE_URL;
    return Boolean(url && !url.includes("placeholder:placeholder"));
}

function createPrismaClient() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString || connectionString.includes("placeholder:placeholder")) {
        throw new Error("DATABASE_URL is not configured.");
    }

    let pool = globalForPrisma.__qrquickPgPool;
    if (!pool) {
        pool = new Pool({
            connectionString,
            max: 5,
            idleTimeoutMillis: 10_000,
            connectionTimeoutMillis: 8_000,
        });
        pool.on("error", (err) => {
            console.error("Unexpected idle PostgreSQL pool error:", err);
        });
        globalForPrisma.__qrquickPgPool = pool;
    }

    const adapter = new PrismaPg(pool);
    return new PrismaClient({
        adapter,
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
}

export function getPrisma() {
    if (!globalForPrisma.__qrquickPrisma) {
        globalForPrisma.__qrquickPrisma = createPrismaClient();
    }
    return globalForPrisma.__qrquickPrisma;
}
