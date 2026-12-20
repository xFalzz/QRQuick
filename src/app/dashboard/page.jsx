import { headers } from "next/headers";
import { redirect } from "next/navigation";
import DashboardClient from "@/features/dashboard/DashboardClient";
import { getServerSession, isAdminUser, isEmailDeliveryConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Dashboard | Cloud-Synced QR, Teams, API Keys & Bio Pages",
    description:
        "Manage your QRQuick dynamic QR codes, team workspaces, campaign folders, scoped API keys, Link-in-Bio / Digital Menu pages, and live analytics.",
    robots: { index: false, follow: false },
};

export default async function DashboardPage() {
    const session = await getServerSession(await headers());
    if (!session?.user?.id) {
        redirect("/login?next=/dashboard");
    }

    return (
        <DashboardClient
            initialUser={{
                id: session.user.id,
                name: session.user.name,
                email: session.user.email,
                emailVerified: Boolean(session.user.emailVerified),
                plan: session.user.plan || "free",
                isAdmin: isAdminUser(session.user),
                emailDeliveryConfigured: isEmailDeliveryConfigured(),
            }}
        />
    );
}
