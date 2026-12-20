"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export default function PricingView() {
    const { pick } = useLang();

    const tiers = [
        {
            name: pick("Free Forever", "Gratis Selamanya"),
            price: "$0",
            period: pick("No credit card, no signup", "Tanpa kartu kredit, tanpa daftar"),
            status: "active",
            ctaHref: "/studio",
            ctaLabel: pick("Start Using Free Now", "Mulai Gratis Sekarang"),
            features: [
                pick("Unlimited permanent Static QR codes (14 types)", "QR Code Statis permanen tanpa batas (14 tipe)"),
                pick("Smart URL Shortener with custom alias, UTM, password & OS routing", "Smart URL Shortener dengan alias kustom, UTM, sandi & routing OS"),
                pick("2048px PNG, Vector SVG, WEBP, A6 Standee PDF & A4 Sticker Sheet", "PNG 2048px, Vektor SVG, WEBP, Standee PDF A6 & Stiker A4"),
                pick("Bulk CSV-to-ZIP generator (up to 100 codes / pack)", "Generator Bulk CSV-to-ZIP (hingga 100 kode / paket)"),
                pick("EMVCo CRC-16 verified QRIS Standee Maker", "Pembuat Standee QRIS terverifikasi EMVCo CRC-16"),
                pick("Live 14-day analytics, CSV export & camera scanner", "Analitik 14 hari, ekspor CSV & pemindai kamera"),
                pick("Fair-use Gemini AI Studio (rate-limited free tier)", "Gemini AI Studio (kuota wajar gratis per koneksi)"),
            ],
        },
        {
            name: "Pro",
            price: "$9",
            period: pick("/ month · Planned Phase 4", "/ bulan · Rencana Fase 4"),
            status: "upcoming",
            ctaHref: "mailto:qrquicks@gmail.com?subject=QRQuick%20Pro%20Early%20Access",
            ctaLabel: pick("Join Pro Waitlist", "Daftar Antrean Pro"),
            features: [
                pick("Cloud-synced user dashboard across devices", "Dashboard akun tersinkronisasi cloud lintas perangkat"),
                pick("Bring your own custom short domain (links.yourbrand.com)", "Domain pendek kustom milik sendiri (links.brandanda.com)"),
                pick("365-day analytics retention & webhook scan notifications", "Retensi analitik 365 hari & notifikasi webhook scan"),
                pick("Higher Gemini AI daily quotas for agencies & creators", "Kuota harian Gemini AI lebih tinggi untuk agensi & kreator"),
                pick("Dynamic bulk campaigns (CSV -> tracked links)", "Kampanye massal dinamis (CSV -> link terlacak)"),
            ],
        },
        {
            name: "Business",
            price: "$29",
            period: pick("/ month · Planned Phase 4", "/ bulan · Rencana Fase 4"),
            status: "upcoming",
            ctaHref: "mailto:qrquicks@gmail.com?subject=QRQuick%20Business%20Inquiry",
            ctaLabel: pick("Contact for Business", "Hubungi untuk Bisnis"),
            features: [
                pick("Multi-seat team workspaces with role-based permissions", "Workspace tim multi-anggota dengan kontrol peran"),
                pick("Multiple custom domains & white-label redirect pages", "Banyak domain kustom & halaman redirect white-label"),
                pick("Scoped REST API keys & dedicated MCP agent server", "API key ber-scope & server MCP khusus AI agent"),
                pick("Audit logs & priority abuse-monitoring SLA", "Log audit keamanan & SLA respons prioritas"),
            ],
        },
    ];

    return (
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
            <div className="max-w-2xl">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    {pick("Transparent Pricing & Roadmap", "Harga Transparan & Roadmap")}
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    {pick("Free tools today. Honest SaaS tiers next.", "Gratis hari ini. Paket SaaS jujur berikutnya.")}
                </h1>
                <p className="mt-2 text-base text-[var(--ink-secondary)]">
                    {pick(
                        "Every tool currently live on QRQuick is completely free with zero hidden paywalls. Paid cloud workspace plans (Pro & Business) will launch only once user accounts and billing are ready.",
                        "Seluruh fitur yang aktif di QRQuick saat ini sepenuhnya gratis tanpa jebakan paywall. Paket cloud berbayar (Pro & Business) baru akan dibuka setelah sistem akun dan pembayaran siap sepenuhnya.",
                    )}
                </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
                {tiers.map((tier) => {
                    const isActive = tier.status === "active";
                    return (
                        <div
                            key={tier.name}
                            className={`flex flex-col justify-between rounded-2xl border p-6 ${
                                isActive
                                    ? "proof-frame border-[var(--brand-solid)] bg-[var(--bg-surface)] shadow-xs"
                                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[var(--ink-primary)]">
                                        {tier.name}
                                    </h2>
                                    <span
                                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 font-mono text-xs font-semibold ${
                                            isActive
                                                ? "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                                : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                                        }`}
                                    >
                                        {isActive ? (
                                            pick("Available Now", "Aktif Sekarang")
                                        ) : (
                                            <>
                                                <Clock className="h-3 w-3" aria-hidden="true" />
                                                {pick("Coming Soon", "Segera Hadir")}
                                            </>
                                        )}
                                    </span>
                                </div>

                                <div className="mt-4 flex items-baseline gap-2">
                                    <span className="font-mono text-4xl font-extrabold tabular-nums text-[var(--ink-primary)]">
                                        {tier.price}
                                    </span>
                                    <span className="text-xs text-[var(--ink-secondary)]">{tier.period}</span>
                                </div>

                                <ul className="mt-6 space-y-2.5 text-sm text-[var(--ink-primary)]">
                                    {tier.features.map((feat) => (
                                        <li key={feat} className="flex items-start gap-2.5">
                                            <CheckCircle2
                                                className={`mt-0.5 h-4 w-4 shrink-0 ${
                                                    isActive ? "text-[var(--status-good)]" : "text-[var(--ink-secondary)]"
                                                }`}
                                                aria-hidden="true"
                                            />
                                            <span>{feat}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="mt-8">
                                {isActive ? (
                                    <Link
                                        href={tier.ctaHref}
                                        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                    >
                                        {tier.ctaLabel}
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </Link>
                                ) : (
                                    <a
                                        href={tier.ctaHref}
                                        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                    >
                                        {tier.ctaLabel}
                                    </a>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
