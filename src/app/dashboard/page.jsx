import { headers } from "next/headers";
import { redirect } from "next/navigation";
import DashboardClient from "@/features/dashboard/DashboardClient";
import { getServerSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Dashboard | Cloud-Synced QR & Short Links",
    description: "Manage your QRQuick dynamic QR codes, short links, live analytics, and upcoming Pro/Business plans.",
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
                plan: session.user.plan || "free",
            }}
        />
    );
}
