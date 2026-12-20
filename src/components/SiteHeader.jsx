import Link from "next/link";
import { QrCode } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

export default function SiteHeader() {
    return (
        <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
                <Link
                    href="/"
                    className="inline-flex min-h-11 items-center gap-2.5 rounded-lg pr-2 text-[var(--ink-primary)]"
                >
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-solid)] text-white">
                        <QrCode className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight">
                        QRQuick
                    </span>
                </Link>

                <nav aria-label="Primary navigation" className="flex items-center gap-1 sm:gap-2">
                    <a
                        href="#studio"
                        className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    >
                        Studio
                    </a>
                    <a
                        href="#how-it-works"
                        className="hidden sm:inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    >
                        Static vs Dynamic
                    </a>
                    <a
                        href="#faq"
                        className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    >
                        FAQ
                    </a>
                    <ThemeToggle />
                </nav>
            </div>
        </header>
    );
}
