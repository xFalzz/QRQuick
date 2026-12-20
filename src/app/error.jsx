"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export default function AppError({ error, reset }) {
    const { pick } = useLang();

    useEffect(() => {
        console.error("[QRQuick UI Error Boundary]", error?.digest || error?.message || error);
    }, [error]);

    return (
        <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-14 text-center sm:px-6">
            <div className="proof-frame w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
                    <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--status-danger)]">
                    {pick("Unexpected Error", "Kesalahan Tak Terduga")}
                </p>
                <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight text-[var(--ink-primary)]">
                    {pick("Something went wrong on this view", "Terjadi kendala pada halaman ini")}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {pick(
                        "Your saved cloud links and local QR history are safe. Try reloading this section or return to the homepage.",
                        "Link cloud tersimpan dan riwayat QR lokal Anda tetap aman. Coba muat ulang bagian ini atau kembali ke beranda.",
                    )}
                </p>
                {error?.digest ? (
                    <p className="mt-3 font-mono text-xs text-[var(--ink-secondary)]">
                        Ref: {error.digest}
                    </p>
                ) : null}
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                    <button
                        type="button"
                        onClick={() => reset()}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                    >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        {pick("Reload Section", "Muat Ulang")}
                    </button>
                    <Link
                        href="/"
                        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                        {pick("Back to Home", "Kembali ke Beranda")}
                    </Link>
                </div>
            </div>
        </div>
    );
}
