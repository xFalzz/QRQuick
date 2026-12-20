"use client";

import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export default function OfflinePage() {
    const { pick } = useLang();

    return (
        <div className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-4 py-14 text-center sm:px-6">
            <div className="proof-frame w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-accent)]">
                    <WifiOff className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--brand-accent)]">
                    {pick("Offline Mode", "Mode Offline")}
                </p>
                <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight text-[var(--ink-primary)]">
                    {pick("You are currently offline", "Koneksi internet sedang terputus")}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {pick(
                        "Dynamic short links, analytics, and QRQuick AI require an internet connection. Previously visited static tools (QR Studio, Bulk Static, and QRIS) remain accessible when cached.",
                        "Short link dinamis, analitik, dan QRQuick AI membutuhkan koneksi internet. Alat statis yang pernah dibuka (QR Studio, Bulk Statis, dan QRIS) tetap dapat dipakai jika sudah tersimpan di cache.",
                    )}
                </p>
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                    >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        {pick("Try Again", "Coba Lagi")}
                    </button>
                    <Link
                        href="/studio"
                        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                        {pick("Open QR Studio", "Buka QR Studio")}
                    </Link>
                </div>
            </div>
        </div>
    );
}
