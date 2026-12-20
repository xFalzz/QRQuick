"use client";

import Link from "next/link";
import { ArrowLeft, QrCode } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export default function NotFoundPage() {
    const { pick } = useLang();

    return (
        <div className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
            <div className="proof-frame w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
                <span className="inline-flex rounded-md bg-[var(--brand-tint)] px-3 py-1 font-mono text-xs font-bold text-[var(--brand-accent)]">
                    HTTP 404
                </span>
                <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)]">
                    {pick("Page not found", "Halaman tidak ditemukan")}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {pick(
                        "The page or short link you requested does not exist or may have been moved.",
                        "Halaman atau short link yang Anda buka tidak tersedia atau mungkin telah dipindahkan.",
                    )}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <Link
                        href="/"
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)]"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        {pick("Back to Home", "Kembali ke Beranda")}
                    </Link>
                    <Link
                        href="/studio"
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                        <QrCode className="h-4 w-4" aria-hidden="true" />
                        {pick("Open QR Studio", "Buka QR Studio")}
                    </Link>
                </div>
            </div>
        </div>
    );
}
