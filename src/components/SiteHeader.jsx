"use client";

import { useEffect, useRef, useState } from "react";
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

    // Tying open state to the active pathname automatically closes the drawer on any navigation
    const [openForPath, setOpenForPath] = useState(null);
    const mobileOpen = openForPath === pathname;
    const menuButtonRef = useRef(null);

    const closeDrawer = ({ restoreFocus = false } = {}) => {
        setOpenForPath(null);
        if (restoreFocus) {
            requestAnimationFrame(() => menuButtonRef.current?.focus());
        }
    };

    useEffect(() => {
        if (!mobileOpen) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setOpenForPath(null);
                requestAnimationFrame(() => menuButtonRef.current?.focus());
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [mobileOpen]);

    const navItems = [
        { href: "/studio", label: t.nav.studio },
        { href: "/shorten", label: t.nav.shorten },
        { href: "/track", label: t.nav.track },
        { href: "/bulk", label: t.nav.bulk },
        { href: "/qris", label: t.nav.qris },
        { href: "/bio", label: t.nav.bio },
        { href: "/ai", label: t.nav.ai },
        { href: "/pricing", label: t.nav.pricing },
        { href: "/developers", label: t.nav.developers },
    ];

    const isSignedIn = Boolean(session?.user?.id);

    return (
        <>
            <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-2.5">
                    <Link
                        href="/"
                        onClick={() => closeDrawer()}
                        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg pr-1 text-[var(--ink-primary)]"
                    >
                        <BrandLogo size={30} />
                        <span className="font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight sm:text-2xl">
                            QRQuick
                        </span>
                    </Link>

                    {/* Desktop Navigation */}
                    <nav
                        aria-label={pick("Primary navigation", "Navigasi utama")}
                        className="hidden items-center gap-0.5 lg:flex"
                    >
                        {navItems.map((item) => {
                            const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    aria-current={active ? "page" : undefined}
                                    className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2 text-xs font-medium transition-colors xl:px-2.5 xl:text-sm ${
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
                            className={`hidden min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors sm:inline-flex ${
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
                            ref={menuButtonRef}
                            type="button"
                            aria-label={
                                mobileOpen
                                    ? pick("Close navigation menu", "Tutup menu navigasi")
                                    : pick("Open navigation menu", "Buka menu navigasi")
                            }
                            aria-expanded={mobileOpen}
                            aria-controls="mobile-nav-drawer"
                            onClick={() => setOpenForPath((prev) => (prev === pathname ? null : pathname))}
                            className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:hidden"
                        >
                            {mobileOpen ? (
                                <X className="h-5 w-5" aria-hidden="true" />
                            ) : (
                                <Menu className="h-5 w-5" aria-hidden="true" />
                            )}
                            <span className="hidden text-xs font-semibold min-[410px]:inline">
                                {mobileOpen ? pick("Close", "Tutup") : pick("Menu", "Menu")}
                            </span>
                        </button>
                    </div>
                </div>

                {/* Mobile Drawer */}
                {mobileOpen ? (
                    <nav
                        id="mobile-nav-drawer"
                        aria-label={pick("Mobile navigation", "Navigasi seluler")}
                        className="animate-fade-slide-in max-h-[calc(100dvh-3.75rem)] overflow-y-auto border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5 shadow-lg sm:max-h-[calc(100dvh-4.25rem)] lg:hidden"
                    >
                        <div className="mb-3">
                            <Link
                                href={isSignedIn ? "/dashboard" : "/login"}
                                onClick={() => closeDrawer()}
                                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)]"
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
                                        onClick={() => closeDrawer()}
                                        aria-current={active ? "page" : undefined}
                                        className={`inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-medium transition-colors ${
                                            active
                                                ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] font-semibold text-[var(--brand-accent)]"
                                                : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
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

            {/* Mobile Drawer Click-Outside Backdrop */}
            {mobileOpen ? (
                <div
                    aria-hidden="true"
                    onClick={() => closeDrawer({ restoreFocus: true })}
                    className="fixed inset-0 top-[61px] z-30 bg-black/30 backdrop-blur-[1px] sm:top-[65px] lg:hidden"
                />
            ) : null}
        </>
    );
}
