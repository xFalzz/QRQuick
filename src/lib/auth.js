import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { isEmailDeliveryConfigured, sendEmailVerificationEmail, sendPasswordResetEmail } from "./email";
import { getPrisma, isDatabaseConfigured } from "./prisma";

const globalForAuth = globalThis;

export { isEmailDeliveryConfigured };

export function isGoogleAuthConfigured() {
    return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function getAdminEmailAllowlist() {
    const raw = process.env.ADMIN_EMAILS || "";
    return new Set(
        raw
            .split(",")
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean),
    );
}

export function isAdminUser(user) {
    if (!user) return false;
    if (user.role === "admin") return true;
    const email = String(user.email || "").trim().toLowerCase();
    if (!email) return false;
    return getAdminEmailAllowlist().has(email);
}

function buildTrustedOrigins() {
    const origins = new Set(["https://qrquicks.vercel.app"]);

    const addSafeOrigin = (rawUrl) => {
        if (!rawUrl) return;
        try {
            origins.add(new URL(rawUrl).origin);
        } catch {
            // ignore malformed env URL
        }
    };

    addSafeOrigin(process.env.NEXT_PUBLIC_APP_URL);
    addSafeOrigin(process.env.BETTER_AUTH_URL);

    // Allow only THIS deployment's exact Vercel preview host (never wildcard *.vercel.app)
    if (process.env.VERCEL_ENV === "preview") {
        if (process.env.VERCEL_URL) addSafeOrigin(`https://${process.env.VERCEL_URL}`);
        if (process.env.VERCEL_BRANCH_URL) addSafeOrigin(`https://${process.env.VERCEL_BRANCH_URL}`);
    }

    if (process.env.NODE_ENV !== "production") {
        origins.add("http://localhost:3000");
        origins.add("http://localhost:3099");
    }

    return Array.from(origins);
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

    const emailEnabled = isEmailDeliveryConfigured();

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
            requireEmailVerification: false,
            resetPasswordTokenExpiresIn: 3600,
            sendResetPassword: async ({ user, url }) => {
                await sendPasswordResetEmail({
                    to: user.email,
                    name: user.name,
                    resetUrl: url,
                });
            },
        },
        emailVerification: {
            sendOnSignUp: emailEnabled,
            autoSignInAfterVerification: true,
            sendVerificationEmail: async ({ user, url }) => {
                await sendEmailVerificationEmail({
                    to: user.email,
                    name: user.name,
                    verifyUrl: url,
                });
            },
        },
        socialProviders,
        user: {
            additionalFields: {
                plan: {
                    type: "string",
                    defaultValue: "free",
                    input: false,
                },
                role: {
                    type: "string",
                    defaultValue: "user",
                    input: false,
                },
            },
        },
        session: {
            expiresIn: 60 * 60 * 24 * 7,
            updateAge: 60 * 60 * 24,
            cookieCache: {
                enabled: true,
                maxAge: 5 * 60,
            },
        },
        trustedOrigins: buildTrustedOrigins(),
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
