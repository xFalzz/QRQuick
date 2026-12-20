import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import ModerationClient from "@/features/admin/ModerationClient";
import { getServerSession, isAdminUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Admin Moderation | QRQuick",
    description: "Internal abuse report moderation and link safety controls.",
    robots: { index: false, follow: false },
};

export default async function AdminModerationPage() {
    const session = await getServerSession(await headers());
    if (!session?.user?.id) {
        redirect("/login?next=/admin/moderation");
    }

    if (!isAdminUser(session.user)) {
        return (
            <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-14 text-center sm:px-6">
                <div className="proof-frame w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
                    <p className="font-mono text-xs font-bold uppercase text-[var(--status-danger)]">HTTP 403 · FORBIDDEN</p>
                    <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--ink-primary)]">
                        Admin access required
                    </h1>
                    <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                        Your account ({session.user.email}) does not have moderator permissions. Add your email to{" "}
                        <code className="font-mono text-xs">ADMIN_EMAILS</code> in Vercel environment variables or grant{" "}
                        <code className="font-mono text-xs">role=&quot;admin&quot;</code> in PostgreSQL to unlock this console.
                    </p>
                    <Link
                        href="/dashboard"
                        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                    >
                        Back to Dashboard
                    </Link>
                </div>
            </div>
        );
    }

    return <ModerationClient adminEmail={session.user.email} />;
}
