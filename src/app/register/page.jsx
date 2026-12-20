import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AuthForm from "@/features/auth/AuthForm";
import { getServerSession, isGoogleAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Create Free Account | QRQuick Dashboard",
    description: "Create a free QRQuick account to sync dynamic QR codes, short links, and scan analytics across devices.",
    robots: { index: false, follow: false },
};

export default async function RegisterPage({ searchParams }) {
    const session = await getServerSession(await headers());
    const params = await searchParams;
    const nextPath = typeof params?.next === "string" && params.next.startsWith("/") && !params.next.startsWith("//")
        ? params.next
        : "/dashboard";

    if (session?.user?.id) {
        redirect(nextPath);
    }

    return <AuthForm mode="register" nextPath={nextPath} googleEnabled={isGoogleAuthConfigured()} />;
}
