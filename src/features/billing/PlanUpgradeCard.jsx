"use client";

import { useState } from "react";
import Link from "next/link";
import {
    AlertCircle,
    ArrowRight,
    Bell,
    CheckCircle2,
    Clock,
    CreditCard,
    RefreshCw,
} from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { getPreferredScrollBehavior, safeReadJson } from "@/lib/utils";

export default function PlanUpgradeCard({
    user = null,
    existingWaitlist = [],
    onWaitlistJoined,
}) {
    const { pick } = useLang();

    const [selectedPlan, setSelectedPlan] = useState("pro");
    const [emailInput, setEmailInput] = useState("");
    const [emailTouched, setEmailTouched] = useState(false);
    const [nameInput, setNameInput] = useState("");
    const [nameTouched, setNameTouched] = useState(false);
    const [billingRegion, setBillingRegion] = useState("indonesia_idr");
    const [useCase, setUseCase] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [joinedPlans, setJoinedPlans] = useState([]);
    const [lastJoinedPlan, setLastJoinedPlan] = useState(null);

    const displayEmail = emailTouched ? emailInput : user?.email || emailInput;
    const displayName = nameTouched ? nameInput : user?.name || nameInput;

    const alreadyOnPro = existingWaitlist.some((w) => w.plan === "pro") || joinedPlans.includes("pro");
    const alreadyOnBusiness =
        existingWaitlist.some((w) => w.plan === "business") || joinedPlans.includes("business");

    const tiers = [
        {
            id: "free",
            name: pick("Free Forever", "Gratis Selamanya"),
            priceUsd: "$0",
            priceIdr: "Rp0",
            period: pick("Active today, no card needed", "Aktif hari ini, tanpa kartu"),
            available: true,
            features: [
                pick("Unlimited permanent Static QR codes (14 types)", "QR Code Statis permanen tanpa batas (14 tipe)"),
                pick("Cloud-synced Dynamic Short Links & Account Dashboard", "Short Link Dinamis & Dashboard Akun tersinkronisasi cloud"),
                pick("Smart URL Shortener (Custom alias, UTM, password, OS routing)", "Smart URL Shortener (Alias kustom, UTM, sandi, routing OS)"),
                pick("2048px PNG, Vector SVG, A6 Standee PDF & A4 Sticker Sheet", "PNG 2048px, Vektor SVG, Standee PDF A6 & Stiker A4"),
                pick("Bulk CSV-to-ZIP (up to 100 static codes) & QRIS CRC-16 Standee", "Bulk CSV-to-ZIP (hingga 100 kode) & Standee QRIS CRC-16"),
                pick("14-day analytics graph, CSV export & camera scanner", "Grafik analitik 14 hari, ekspor CSV & pemindai kamera"),
                pick("QRQuick AI Studio for signed-in accounts (40 free requests/day)", "QRQuick AI Studio untuk akun terdaftar (40 permintaan gratis/hari)"),
            ],
        },
        {
            id: "pro",
            name: "Pro",
            priceUsd: "$9",
            priceIdr: "Est. Rp99.000",
            period: pick("/ month · Payment not yet available", "/ bulan · Pembayaran belum tersedia"),
            available: false,
            joined: alreadyOnPro,
            features: [
                pick("Custom branded short domain (go.yourbrand.com)", "Domain pendek kustom milik sendiri (go.brandanda.com)"),
                pick("365-day scan history retention & scheduled CSV email reports", "Retensi analitik 365 hari & laporan CSV terjadwal"),
                pick("Dynamic Bulk CSV (batch tracked short links + analytics)", "Bulk CSV Dinamis (batch short link terlacak + analitik)"),
                pick("Webhook notifications on scan events & link expiry", "Notifikasi webhook saat scan atau link kedaluwarsa"),
                pick("Higher daily QRQuick AI Studio quotas for creators & cafes", "Kuota harian QRQuick AI Studio jauh lebih tinggi"),
            ],
        },
        {
            id: "business",
            name: "Business",
            priceUsd: "$29",
            priceIdr: "Est. Rp299.000",
            period: pick("/ month · Payment not yet available", "/ bulan · Pembayaran belum tersedia"),
            available: false,
            joined: alreadyOnBusiness,
            features: [
                pick("Multi-seat team workspaces with Admin / Editor / Viewer roles", "Workspace tim multi-anggota dengan peran Admin / Editor / Viewer"),
                pick("Multiple custom domains & white-label password-gate screens", "Banyak domain kustom & halaman sandi white-label"),
                pick("Scoped REST API keys & dedicated MCP server for AI agents", "API key ber-scope & server MCP khusus AI agent"),
                pick("Audit logs, abuse-monitoring alerts & priority support SLA", "Log audit keamanan, peringatan penyalahgunaan & dukungan prioritas"),
            ],
        },
    ];

    const handleJoinWaitlist = async (event) => {
        event.preventDefault();
        setError(null);
        const normalizedEmail = displayEmail.trim().toLowerCase();
        if (!normalizedEmail || !normalizedEmail.includes("@")) {
            setError(pick("Please enter a valid email address.", "Masukkan alamat email yang valid."));
            return;
        }
        setSubmitting(true);
        try {
            const res = await fetch("/api/waitlist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: normalizedEmail,
                    name: displayName.trim() || undefined,
                    plan: selectedPlan,
                    billingRegion,
                    useCase: useCase.trim() || undefined,
                }),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                setError(data?.message || pick("Could not save your request.", "Gagal menyimpan permintaan Anda."));
                return;
            }
            setJoinedPlans((prev) => (prev.includes(selectedPlan) ? prev : [...prev, selectedPlan]));
            setLastJoinedPlan(selectedPlan);
            setUseCase("");
            onWaitlistJoined?.(data?.entry);
        } catch {
            setError(pick("Network error while joining waitlist.", "Kesalahan jaringan saat mendaftar waitlist."));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-8">
            {/* Explicit Honest Payment Availability Banner */}
            <div
                role="note"
                className="flex items-start gap-3 rounded-xl border border-[var(--status-warn)] bg-[var(--status-warn-bg)] p-4 sm:p-5"
            >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-warn)]" aria-hidden="true" />
                <div className="space-y-1 text-sm">
                    <p className="font-bold text-[var(--ink-primary)]">
                        {pick(
                            "Payment checkout is not yet available",
                            "Pembayaran online belum tersedia saat ini",
                        )}
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
                        {pick(
                            "QRQuick Pro and Business plans are currently in preparation while we finalize billing infrastructure (USD global cards and Indonesian QRIS / Virtual Account). All live features and cloud dashboard sync remain 100% free today.",
                            "Paket berbayar QRQuick Pro dan Business sedang dalam tahap persiapan infrastruktur pembayaran (kartu global USD dan QRIS / Virtual Account Indonesia). Seluruh fitur aktif dan sinkronisasi dashboard cloud tetap 100% gratis hari ini.",
                        )}
                    </p>
                </div>
            </div>

            {/* 3-Tier Cards (1 col phone -> 2 col tablet -> 3 col desktop) */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                {tiers.map((tier) => (
                    <div
                        key={tier.id}
                        className={`flex flex-col justify-between rounded-2xl border p-5 sm:p-6 ${
                            tier.available
                                ? "proof-frame border-[var(--brand-solid)] bg-[var(--bg-surface)] shadow-xs"
                                : selectedPlan === tier.id
                                  ? "border-[var(--brand-accent)] bg-[var(--bg-surface)]"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                        }`}
                    >
                        <div>
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[var(--ink-primary)]">
                                    {tier.name}
                                </h3>
                                <span
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 font-mono text-xs font-semibold ${
                                        tier.available
                                            ? "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                            : "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                                    }`}
                                >
                                    {tier.available ? (
                                        user ? pick("Your Current Plan", "Paket Aktif Anda") : pick("Active Now", "Aktif Sekarang")
                                    ) : (
                                        <>
                                            <Clock className="h-3 w-3" aria-hidden="true" />
                                            {pick("Payment Soon", "Pembayaran Segera")}
                                        </>
                                    )}
                                </span>
                            </div>

                            <div className="mt-4 flex flex-wrap items-baseline gap-2">
                                <span className="font-mono text-4xl font-extrabold tabular-nums text-[var(--ink-primary)]">
                                    {tier.priceUsd}
                                </span>
                                <span className="font-mono text-xs font-medium text-[var(--ink-secondary)]">
                                    ({tier.priceIdr})
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-[var(--ink-secondary)]">{tier.period}</p>

                            <ul className="mt-5 space-y-2.5 text-sm text-[var(--ink-primary)]">
                                {tier.features.map((feat) => (
                                    <li key={feat} className="flex items-start gap-2.5">
                                        <CheckCircle2
                                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                                                tier.available ? "text-[var(--status-good)]" : "text-[var(--ink-secondary)]"
                                            }`}
                                            aria-hidden="true"
                                        />
                                        <span>{feat}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="mt-7">
                            {tier.available ? (
                                user ? (
                                    <Link
                                        href="/studio"
                                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                    >
                                        {pick("Open QR Studio", "Buka QR Studio")}
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </Link>
                                ) : (
                                    <Link
                                        href="/register"
                                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                    >
                                        {pick("Create Free Account", "Daftar Akun Gratis")}
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </Link>
                                )
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedPlan(tier.id);
                                        document
                                            .getElementById("waitlist-form-panel")
                                            ?.scrollIntoView({ behavior: getPreferredScrollBehavior() });
                                    }}
                                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--brand-solid)] hover:text-[var(--brand-accent)]"
                                >
                                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                                    {tier.joined
                                        ? pick(`Registered for ${tier.name} Updates`, `Terdaftar di Antrean ${tier.name}`)
                                        : pick(`Notify Me When ${tier.name} Opens`, `Kabari Saat ${tier.name} Dibuka`)}
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* Early Access / Payment Launch Notification Form (Persisted to PostgreSQL) */}
            <div
                id="waitlist-form-panel"
                className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
            >
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-tint)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--brand-accent)]">
                            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                            {pick("Early Access Notification · No Charge Today", "Notifikasi Akses Awal · Tanpa Biaya Hari Ini")}
                        </span>
                        <h3 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Get notified when Pro & Business billing launches", "Dapatkan kabar saat pembayaran Pro & Business dibuka")}
                        </h3>
                        <p className="mt-1 max-w-2xl text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Payment gateway integration is not live yet. Leave your preferred tier and payment currency so we prioritize the checkout method you need most.",
                                "Integrasi payment gateway belum aktif saat ini. Pilih paket dan metode pembayaran pilihan Anda agar kami memprioritaskan metode yang paling Anda butuhkan.",
                            )}
                        </p>
                    </div>
                </div>

                {lastJoinedPlan ? (
                    <div
                        role="status"
                        className="mt-5 flex items-start gap-3 rounded-xl border border-[var(--status-good)] bg-[var(--status-good-bg)] p-4 text-sm text-[var(--status-good)]"
                    >
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                        <div>
                            <p className="font-bold">
                                {pick(
                                    `You are on the ${lastJoinedPlan.toUpperCase()} early-access list.`,
                                    `Anda terdaftar di daftar tunggu paket ${lastJoinedPlan.toUpperCase()}.`,
                                )}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--ink-primary)]">
                                {pick(
                                    "Online payment is not yet available. No charge was made, and we will email you as soon as checkout opens.",
                                    "Pembayaran online belum tersedia. Tidak ada tagihan apa pun, dan kami akan mengabari lewat email begitu checkout dibuka.",
                                )}
                            </p>
                        </div>
                    </div>
                ) : null}

                <form onSubmit={handleJoinWaitlist} noValidate className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                        <label htmlFor="wl-plan" className="block text-xs font-semibold text-[var(--ink-primary)]">
                            {pick("Interested Plan", "Paket yang Diminati")}
                        </label>
                        <select
                            id="wl-plan"
                            className="qr-input text-sm"
                            value={selectedPlan}
                            onChange={(e) => setSelectedPlan(e.target.value)}
                        >
                            <option value="pro">
                                {pick(
                                    "Pro ($9/mo · Custom Domain, 365d Analytics, Higher AI)",
                                    "Pro (Est. Rp99rb/bln · Domain Kustom, Analitik 365h, AI Tinggi)",
                                )}
                            </option>
                            <option value="business">
                                {pick(
                                    "Business ($29/mo · Teams, Scoped API Keys, MCP)",
                                    "Business (Est. Rp299rb/bln · Tim, API Key Ber-scope, MCP)",
                                )}
                            </option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="wl-region" className="block text-xs font-semibold text-[var(--ink-primary)]">
                            {pick("Preferred Payment Method", "Metode Pembayaran yang Diinginkan")}
                        </label>
                        <select
                            id="wl-region"
                            className="qr-input text-sm"
                            value={billingRegion}
                            onChange={(e) => setBillingRegion(e.target.value)}
                        >
                            <option value="indonesia_idr">
                                {pick(
                                    "Indonesia IDR (QRIS, Virtual Account, GoPay/ShopeePay)",
                                    "Indonesia IDR (QRIS, Virtual Account, GoPay/ShopeePay)",
                                )}
                            </option>
                            <option value="global_usd">
                                {pick(
                                    "Global USD (International Card, Apple Pay, PayPal)",
                                    "USD Global (Kartu Internasional, Apple Pay, PayPal)",
                                )}
                            </option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="wl-email" className="block text-xs font-semibold text-[var(--ink-primary)]">
                            {pick("Notification Email", "Email Notifikasi")} *
                        </label>
                        <input
                            id="wl-email"
                            type="email"
                            required
                            className="qr-input text-sm"
                            placeholder="you@company.com"
                            value={displayEmail}
                            onChange={(e) => {
                                setEmailTouched(true);
                                setEmailInput(e.target.value);
                            }}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="wl-name" className="block text-xs font-semibold text-[var(--ink-primary)]">
                            {pick("Name / Business (optional)", "Nama / Usaha (opsional)")}
                        </label>
                        <input
                            id="wl-name"
                            type="text"
                            className="qr-input text-sm"
                            placeholder="Kopi Nusantara"
                            value={displayName}
                            onChange={(e) => {
                                setNameTouched(true);
                                setNameInput(e.target.value);
                            }}
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                        <label htmlFor="wl-usecase" className="block text-xs font-semibold text-[var(--ink-primary)]">
                            {pick("Which paid feature do you need first? (optional)", "Fitur berbayar mana yang paling Anda butuhkan dulu? (opsional)")}
                        </label>
                        <input
                            id="wl-usecase"
                            type="text"
                            maxLength={300}
                            className="qr-input text-sm"
                            placeholder={pick(
                                "e.g. Custom domain links.mybrand.com + 100 dynamic packaging QR codes",
                                "mis. Domain kustom links.tokoku.id + analitik 1 tahun untuk kemasan produk",
                            )}
                            value={useCase}
                            onChange={(e) => setUseCase(e.target.value)}
                        />
                    </div>

                    {error ? (
                        <p role="alert" className="text-xs font-medium text-[var(--status-danger)] md:col-span-2">
                            {error}
                        </p>
                    ) : null}

                    <div className="md:col-span-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--ink-primary)] px-6 text-sm font-semibold text-[var(--bg-surface)] hover:opacity-90 disabled:opacity-50"
                        >
                            {submitting ? (
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Bell className="h-4 w-4" aria-hidden="true" />
                            )}
                            {submitting
                                ? pick("Saving...", "Menyimpan...")
                                : pick("Join Waitlist (Free, No Payment Yet)", "Daftar Waitlist (Gratis, Belum Ada Pembayaran)")}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
