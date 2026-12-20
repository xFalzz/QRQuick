import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AuthForm from "@/features/auth/AuthForm";
import { getServerSession, isGoogleAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Sign In | QRQuick Dashboard",
    description: "Sign in to your QRQuick account to manage cloud-synced dynamic QR codes, short links, and analytics.",
    robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }) {
    const session = await getServerSession(await headers());
    const params = await searchParams;
    const nextPath = typeof params?.next === "string" && params.next.startsWith("/") && !params.next.startsWith("//")
        ? params.next
        : "/dashboard";

    if (session?.user?.id) {
        redirect(nextPath);
    }

    return <AuthForm mode="login" nextPath={nextPath} googleEnabled={isGoogleAuthConfigured()} />;
}
