"use client";

import { useLang } from "@/components/LanguageProvider";
import { authClient } from "@/lib/auth-client";
import PlanUpgradeCard from "@/features/billing/PlanUpgradeCard";

export default function PricingView() {
    const { pick } = useLang();
    const { data: session } = authClient.useSession();

    return (
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8">
            <div className="mb-6 max-w-2xl sm:mb-8">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    {pick("Transparent Pricing & Payment Status", "Harga Transparan & Status Pembayaran")}
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.9rem] leading-[1.08] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-5xl">
                    {pick("Free tools & cloud dashboard today. Paid plans next.", "Alat gratis & dashboard cloud hari ini. Paket berbayar menyusul.")}
                </h1>
                <p className="mt-2 text-sm text-[var(--ink-secondary)] sm:text-base">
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
