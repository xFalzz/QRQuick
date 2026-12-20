import { execSync } from "node:child_process";
import "dotenv/config";

const url = process.env.DATABASE_URL;
if (!url || url.includes("placeholder:placeholder")) {
    console.log("[safe-migrate] DATABASE_URL is not configured; skipping prisma migrate deploy.");
    process.exit(0);
}

console.log("[safe-migrate] Running controlled prisma migrate deploy...");
execSync("npx prisma migrate deploy", { stdio: "inherit" });
console.log("[safe-migrate] Database migrations are up to date.");
