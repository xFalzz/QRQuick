"use client";

import { useLang } from "@/components/LanguageProvider";
import { authClient } from "@/lib/auth-client";
import PlanUpgradeCard from "@/features/billing/PlanUpgradeCard";

export default function PricingView() {
    const { pick } = useLang();
    const { data: session } = authClient.useSession();

    return (
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
            <div className="mb-8 max-w-2xl">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    {pick("Transparent Pricing & Payment Status", "Harga Transparan & Status Pembayaran")}
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    {pick("Free tools & cloud dashboard today. Paid plans next.", "Alat gratis & dashboard cloud hari ini. Paket berbayar menyusul.")}
                </h1>
                <p className="mt-2 text-base text-[var(--ink-secondary)]">
                    {pick(
                        "Create a free account to sync your dynamic QR codes and short links across devices. Online payment for Pro and Business tiers is not yet open.",
                        "Buat akun gratis untuk menyinkronkan QR dinamis dan short link lintas perangkat. Pembayaran online untuk paket Pro dan Business belum dibuka saat ini.",
                    )}
                </p>
            </div>

            <PlanUpgradeCard user={session?.user || null} />
        </div>
    );
}
