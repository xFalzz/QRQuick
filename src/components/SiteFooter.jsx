"use client";

import Link from "next/link";
import { Globe, Mail } from "lucide-react";
import BrandLogo from "./BrandLogo";
import { useLang } from "./LanguageProvider";

export default function SiteFooter() {
    const { t, pick } = useLang();
    const year = new Date().getFullYear();

    return (
        <footer className="mt-20 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
                <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
                    {/* Brand Column */}
                    <div className="space-y-3 md:col-span-4">
                        <Link href="/" className="inline-flex items-center gap-2.5 text-[var(--ink-primary)]">
                            <BrandLogo size={32} />
                            <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight">
                                QRQuick
                            </span>
                        </Link>
                        <p className="max-w-xs text-sm leading-relaxed text-[var(--ink-secondary)]">
                            {pick(
                                "Print-ready QR code studio, smart link shortener, and AI campaign tools built with transparent permanence.",
                                "Studio QR Code siap cetak, pemendek link cerdas, dan alat kampanye AI dengan prinsip transparan tanpa jebakan.",
                            )}
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                            <a
                                href="https://www.linkedin.com/in/qrquick-cooperation/"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="QRQuick on LinkedIn"
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            >
                                <Globe className="h-5 w-5" aria-hidden="true" />
                            </a>
                            <a
                                href="mailto:qrquicks@gmail.com"
                                aria-label="Email QRQuick support"
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            >
                                <Mail className="h-5 w-5" aria-hidden="true" />
                            </a>
                        </div>
                    </div>

                    {/* Product */}
                    <div className="space-y-3 md:col-span-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                            {t.footer.product}
                        </h3>
                        <ul className="space-y-2 text-sm text-[var(--ink-secondary)]">
                            <li><Link href="/studio" className="hover:text-[var(--brand-accent)]">{t.nav.studio}</Link></li>
                            <li><Link href="/shorten" className="hover:text-[var(--brand-accent)]">{t.nav.shorten}</Link></li>
                            <li><Link href="/track" className="hover:text-[var(--brand-accent)]">{t.nav.track}</Link></li>
                            <li><Link href="/bulk" className="hover:text-[var(--brand-accent)]">{pick("Bulk CSV Generator", "Generator CSV Massal")}</Link></li>
                            <li><Link href="/qris" className="hover:text-[var(--brand-accent)]">{pick("QRIS Standee Maker", "Pembuat Standee QRIS")}</Link></li>
                            <li><Link href="/ai" className="hover:text-[var(--brand-accent)]">{t.nav.ai}</Link></li>
                        </ul>
                    </div>

                    {/* Specialized Tools & Developers */}
                    <div className="space-y-3 md:col-span-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                            {t.footer.solutions}
                        </h3>
                        <ul className="space-y-2 text-sm text-[var(--ink-secondary)]">
                            <li><Link href="/tools/wifi-qr" className="hover:text-[var(--brand-accent)]">WiFi QR Generator</Link></li>
                            <li><Link href="/tools/whatsapp-qr" className="hover:text-[var(--brand-accent)]">WhatsApp QR Generator</Link></li>
                            <li><Link href="/tools/vcard-qr" className="hover:text-[var(--brand-accent)]">vCard Contact QR</Link></li>
                            <li><Link href="/tools/url-shortener" className="hover:text-[var(--brand-accent)]">Smart URL Shortener</Link></li>
                            <li><Link href="/use-cases" className="hover:text-[var(--brand-accent)]">{t.nav.useCases}</Link></li>
                            <li><Link href="/developers" className="hover:text-[var(--brand-accent)]">{t.nav.developers} & API</Link></li>
                        </ul>
                    </div>

                    {/* Company & Trust */}
                    <div className="space-y-3 md:col-span-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                            {t.footer.company}
                        </h3>
                        <ul className="space-y-2 text-sm text-[var(--ink-secondary)]">
                            <li><Link href="/pricing" className="hover:text-[var(--brand-accent)]">{t.nav.pricing}</Link></li>
                            <li><Link href="/about" className="hover:text-[var(--brand-accent)]">{pick("About", "Tentang")}</Link></li>
                            <li><Link href="/security" className="hover:text-[var(--brand-accent)]">{pick("Security", "Keamanan")}</Link></li>
                            <li><Link href="/privacy" className="hover:text-[var(--brand-accent)]">{pick("Privacy", "Privasi")}</Link></li>
                            <li><Link href="/terms" className="hover:text-[var(--brand-accent)]">{pick("Terms", "Ketentuan")}</Link></li>
                            <li><Link href="/report" className="hover:text-[var(--brand-accent)]">{pick("Report Abuse", "Lapor Penyalahgunaan")}</Link></li>
                        </ul>
                    </div>
                </div>

                <div className="mt-10 flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-6 text-xs text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between">
                    <p>© {year} QRQuick. {t.footer.trademark}</p>
                    <p className="font-mono">Optical Print Proof v3 · EN / ID</p>
                </div>
            </div>
        </footer>
    );
}
