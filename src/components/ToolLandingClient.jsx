"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export function ToolLandingHeader({ tool }) {
    const { pick } = useLang();
    return (
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <nav aria-label={pick("Breadcrumb", "Navigasi lokasi")} className="mb-3 text-xs text-[var(--ink-secondary)]">
                <Link href="/" className="hover:text-[var(--brand-accent)]">
                    {pick("Home", "Beranda")}
                </Link>
                <span className="mx-2">/</span>
                <span className="font-medium text-[var(--ink-primary)]">{pick(tool.heading, tool.headingId)}</span>
            </nav>

            <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                {pick(tool.badge, tool.badgeId)}
            </span>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                {pick(tool.heading, tool.headingId)}
            </h1>
            <p className="mt-2 max-w-2xl text-base leading-relaxed text-[var(--ink-secondary)]">
                {pick(tool.intro, tool.introId)}
            </p>
        </div>
    );
}

export function ToolTipsCard({ tool }) {
    const { lang, pick } = useLang();
    const tips = lang === "id" && tool.tipsId ? tool.tipsId : tool.tips;

    return (
        <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    {pick("Best practices for printing and sharing", "Panduan terbaik untuk mencetak dan membagikan")}
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm text-[var(--ink-primary)]">
                    {tips.map((tip) => (
                        <li key={tip} className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                            <span>{tip}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
