"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogIn, Menu, X } from "lucide-react";
import BrandLogo from "./BrandLogo";
import LanguageToggle from "./LanguageToggle";
import ThemeToggle from "./ThemeToggle";
import { useLang } from "./LanguageProvider";
import { authClient } from "@/lib/auth-client";

export default function SiteHeader() {
    const pathname = usePathname();
    const { t, pick } = useLang();
    const { data: session } = authClient.useSession();
    const [mobileOpen, setMobileOpen] = useState(false);

    const navItems = [
        { href: "/studio", label: t.nav.studio },
        { href: "/shorten", label: t.nav.shorten },
        { href: "/track", label: t.nav.track },
        { href: "/bulk", label: t.nav.bulk },
        { href: "/qris", label: t.nav.qris },
        { href: "/ai", label: t.nav.ai },
        { href: "/pricing", label: t.nav.pricing },
        { href: "/developers", label: t.nav.developers },
    ];

    const isSignedIn = Boolean(session?.user?.id);

    return (
        <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
                <Link
                    href="/"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg pr-1 text-[var(--ink-primary)]"
                >
                    <BrandLogo size={32} />
                    <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight">
                        QRQuick
                    </span>
                </Link>

                {/* Desktop Navigation */}
                <nav aria-label="Primary navigation" className="hidden items-center gap-0.5 lg:flex">
                    {navItems.map((item) => {
                        const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={active ? "page" : undefined}
                                className={`inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-medium transition-colors xl:px-2.5 xl:text-sm ${
                                    active
                                        ? "bg-[var(--brand-tint)] font-semibold text-[var(--brand-accent)]"
                                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                                }`}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <Link
                        href={isSignedIn ? "/dashboard" : "/login"}
                        className={`hidden min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors sm:inline-flex ${
                            isSignedIn
                                ? "bg-[var(--brand-solid)] text-white hover:bg-[var(--brand-solid-hover)]"
                                : "border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                    >
                        {isSignedIn ? (
                            <>
                                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{pick("Dashboard", "Dashboard")}</span>
                            </>
                        ) : (
                            <>
                                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{pick("Sign In", "Masuk")}</span>
                            </>
                        )}
                    </Link>
                    <LanguageToggle />
                    <ThemeToggle />
                    <button
                        type="button"
                        aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
                        aria-expanded={mobileOpen}
                        aria-controls="mobile-nav-drawer"
                        onClick={() => setMobileOpen((v) => !v)}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
                    >
                        {mobileOpen ? (
                            <X className="h-5 w-5" aria-hidden="true" />
                        ) : (
                            <Menu className="h-5 w-5" aria-hidden="true" />
                        )}
                    </button>
                </div>
            </div>

            {/* Mobile Drawer */}
            {mobileOpen ? (
                <nav
                    id="mobile-nav-drawer"
                    aria-label="Mobile navigation"
                    className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden"
                >
                    <div className="mb-2.5">
                        <Link
                            href={isSignedIn ? "/dashboard" : "/login"}
                            onClick={() => setMobileOpen(false)}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white"
                        >
                            {isSignedIn ? (
                                <>
                                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                                    <span>{pick("Open My Dashboard", "Buka Dashboard Saya")}</span>
                                </>
                            ) : (
                                <>
                                    <LogIn className="h-4 w-4" aria-hidden="true" />
                                    <span>{pick("Sign In / Create Free Account", "Masuk / Daftar Akun Gratis")}</span>
                                </>
                            )}
                        </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        {navItems.map((item) => {
                            const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMobileOpen(false)}
                                    aria-current={active ? "page" : undefined}
                                    className={`inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-medium ${
                                        active
                                            ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] font-semibold text-[var(--brand-accent)]"
                                            : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </div>
                </nav>
            ) : null}
        </header>
    );
}
