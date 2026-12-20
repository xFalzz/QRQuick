"use client";

import Link from "next/link";
import { Globe, Mail } from "lucide-react";
import BrandLogo from "./BrandLogo";
import { PwaInstallButton } from "./PwaManager";
import { useLang } from "./LanguageProvider";

export default function SiteFooter() {
    const { t, pick } = useLang();
    const year = new Date().getFullYear();

    return (
        <footer className="mt-12 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:mt-20">
            <div className="mx-auto max-w-6xl px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-10 sm:px-6 sm:py-12">
                <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-10">
                    {/* Brand Column */}
                    <div className="space-y-3 md:col-span-4">
                        <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 text-[var(--ink-primary)]">
                            <BrandLogo size={32} />
                            <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight">
                                QRQuick
                            </span>
                        </Link>
                        <p className="max-w-xs text-sm leading-relaxed text-[var(--ink-secondary)]">
                            {pick(
                                "Print-ready QR code studio, smart link shortener, and QRQuick AI tools built with Optical Print Proof permanence.",
                                "Studio QR Code siap cetak, pemendek link cerdas, dan QRQuick AI dengan prinsip Optical Print Proof tanpa jebakan.",
                            )}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            <a
                                href="https://www.linkedin.com/in/qrquick-cooperation/"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={pick("QRQuick on LinkedIn", "QRQuick di LinkedIn")}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            >
                                <Globe className="h-5 w-5" aria-hidden="true" />
                            </a>
                            <a
                                href="mailto:qrquicks@gmail.com"
                                aria-label={pick("Email QRQuick support", "Email dukungan QRQuick")}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            >
                                <Mail className="h-5 w-5" aria-hidden="true" />
                            </a>
                            <PwaInstallButton />
                        </div>
                    </div>

                    {/* Responsive 2-column mobile -> 3-column tablet/desktop link groups */}
                    <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 md:col-span-8">
                        {/* Product */}
                        <div className="space-y-2">
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                                {t.footer.product}
                            </h3>
                            <ul className="space-y-0.5 text-sm text-[var(--ink-secondary)]">
                                <li><Link href="/studio" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{t.nav.studio}</Link></li>
                                <li><Link href="/shorten" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{t.nav.shorten}</Link></li>
                                <li><Link href="/track" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{t.nav.track}</Link></li>
                                <li><Link href="/bulk" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("Bulk CSV Generator", "Generator CSV Massal")}</Link></li>
                                <li><Link href="/qris" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("QRIS Standee Maker", "Pembuat Standee QRIS")}</Link></li>
                                <li><Link href="/bio" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("Bio & Digital Menu", "Bio & Menu Digital")}</Link></li>
                                <li><Link href="/ai" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{t.nav.ai}</Link></li>
                            </ul>
                        </div>

                        {/* Specialized Tools & Developers */}
                        <div className="space-y-2">
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                                {t.footer.solutions}
                            </h3>
                            <ul className="space-y-0.5 text-sm text-[var(--ink-secondary)]">
                                <li><Link href="/tools/wifi-qr" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("WiFi QR Generator", "Generator QR WiFi")}</Link></li>
                                <li><Link href="/tools/whatsapp-qr" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("WhatsApp QR Generator", "Generator QR WhatsApp")}</Link></li>
                                <li><Link href="/tools/vcard-qr" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("vCard Contact QR", "QR Kontak vCard")}</Link></li>
                                <li><Link href="/tools/url-shortener" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("Smart URL Shortener", "Pemendek URL Cerdas")}</Link></li>
                                <li><Link href="/use-cases" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{t.nav.useCases}</Link></li>
                                <li><Link href="/developers" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("Developers & MCP API", "Developer & API MCP")}</Link></li>
                            </ul>
                        </div>

                        {/* Company & Trust */}
                        <div className="col-span-2 space-y-2 sm:col-span-1">
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                                {t.footer.company}
                            </h3>
                            <ul className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-sm text-[var(--ink-secondary)] sm:block sm:space-y-0.5">
                                <li><Link href="/pricing" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{t.nav.pricing}</Link></li>
                                <li><Link href="/about" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("About", "Tentang")}</Link></li>
                                <li><Link href="/security" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("Security", "Keamanan")}</Link></li>
                                <li><Link href="/privacy" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("Privacy", "Privasi")}</Link></li>
                                <li><Link href="/terms" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("Terms", "Ketentuan")}</Link></li>
                                <li><Link href="/report" className="inline-flex min-h-11 items-center hover:text-[var(--brand-accent)] sm:min-h-9">{pick("Report Abuse", "Lapor Penyalahgunaan")}</Link></li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div className="mt-8 flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-5 text-xs text-[var(--ink-secondary)] sm:mt-10 sm:flex-row sm:items-center sm:justify-between sm:pt-6">
                    <p suppressHydrationWarning>© {year} QRQuick. {t.footer.trademark}</p>
                    <p className="font-mono">QRQuick Optical Print Proof · EN / ID</p>
                </div>
            </div>
        </footer>
    );
}
