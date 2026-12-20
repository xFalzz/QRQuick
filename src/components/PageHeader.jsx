"use client";

import { useLang } from "./LanguageProvider";

export default function PageHeader({
    badge,
    title,
    description,
    badgeTone = "brand",
    containerClass = "",
}) {
    const { pick } = useLang();

    const badgeColor =
        badgeTone === "good" ? "text-[var(--status-good)]" : "text-[var(--brand-accent)]";

    return (
        <div className={containerClass}>
            {badge ? (
                <span
                    className={`inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium ${badgeColor}`}
                >
                    {Array.isArray(badge) ? pick(badge[0], badge[1]) : badge}
                </span>
            ) : null}
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.9rem] leading-[1.08] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-5xl">
                {Array.isArray(title) ? pick(title[0], title[1]) : title}
            </h1>
            {description ? (
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
                    {Array.isArray(description) ? pick(description[0], description[1]) : description}
                </p>
            ) : null}
        </div>
    );
}
