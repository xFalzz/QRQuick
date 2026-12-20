import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { getPrisma, isDatabaseConfigured } from "./prisma";

const globalForAuth = globalThis;

export function isGoogleAuthConfigured() {
    return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function getAuth() {
    if (globalForAuth.__qrquickAuth) {
        return globalForAuth.__qrquickAuth;
    }

    const socialProviders = {};
    if (isGoogleAuthConfigured()) {
        socialProviders.google = {
            clientId: process.env.GOOGLE_CLIENT_ID.trim(),
            clientSecret: process.env.GOOGLE_CLIENT_SECRET.trim(),
        };
    }

    const instance = betterAuth({
        appName: "QRQuick",
        basePath: "/api/auth",
        database: prismaAdapter(getPrisma(), {
            provider: "postgresql",
        }),
        emailAndPassword: {
            enabled: true,
            minPasswordLength: 8,
            maxPasswordLength: 128,
            autoSignIn: true,
        },
        socialProviders,
        user: {
            additionalFields: {
                plan: {
                    type: "string",
                    defaultValue: "free",
                    input: false,
                },
            },
        },
        session: {
            expiresIn: 60 * 60 * 24 * 7, // 7 days
            updateAge: 60 * 60 * 24, // refresh daily
            cookieCache: {
                enabled: true,
                maxAge: 5 * 60, // 5 min signed cache
            },
        },
        trustedOrigins: [
            "https://qrquicks.vercel.app",
            "https://*.vercel.app",
            "http://localhost:3000",
            "http://localhost:3099",
        ],
        rateLimit: {
            enabled: true,
            window: 60,
            max: 30,
        },
        plugins: [nextCookies()],
    });

    globalForAuth.__qrquickAuth = instance;
    return instance;
}

export async function getServerSession(requestHeaders) {
    if (!isDatabaseConfigured()) return null;
    try {
        const auth = getAuth();
        const session = await auth.api.getSession({
            headers: requestHeaders,
        });
        return session || null;
    } catch (error) {
        if (error && typeof error === "object" && "digest" in error) {
            throw error;
        }
        return null;
    }
}
