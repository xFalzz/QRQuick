"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    Archive,
    ArrowRight,
    BarChart3,
    Check,
    Code2,
    Copy,
    ExternalLink,
    Link2,
    QrCode,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    Store,
    Wifi,
} from "lucide-react";
import { useLang } from "./LanguageProvider";
import HowItWorks from "./HowItWorks";
import AccordionComponent from "./AccordionComponent";
import { addHistoryEntry } from "@/features/qr-studio/history-store";
import { normalizeUrlInput } from "@/lib/url-validation";
import { safeReadJson } from "@/lib/utils";

export default function HomeClient() {
    const { t, pick } = useLang();

    const [quickUrl, setQuickUrl] = useState("");
    const [quickAlias, setQuickAlias] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [created, setCreated] = useState(null);
    const [copied, setCopied] = useState(false);
    const copyTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    const handleQuickShorten = async (event) => {
        event.preventDefault();
        setError(null);
        const normalized = normalizeUrlInput(quickUrl, { allowImplicitHttps: true });
        if (!normalized) {
            setError(pick("Enter a valid URL (e.g. https://example.com).", "Masukkan URL yang valid (mis. https://tokomu.id)."));
            return;
        }
        setLoading(true);
        try {
            const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    longLink: normalized,
                    customSlug: quickAlias.trim() || undefined,
                    qrType: "shortener",
                }),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok || !data) {
                setError(data?.message || pick("Could not shorten link.", "Gagal memperpendek link."));
                return;
            }
            const shortUrl = `${window.location.origin}/${data.shortLink}`;
            setCreated({ ...data, shortUrl });
            addHistoryEntry({
                id: data.id,
                qrType: "url",
                mode: "dynamic",
                shortLink: data.shortLink,
                editToken: data.editToken || undefined,
                encodedValue: shortUrl,
                longLink: data.longLink,
                isActive: data.isActive,
                createdAt: data.createdAt,
            });
        } catch {
            setError(pick("Could not reach the link service right now.", "Layanan short link sedang tidak dapat dihubungi."));
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = async () => {
        if (!created?.shortUrl) return;
        try {
            await navigator.clipboard.writeText(created.shortUrl);
            setCopied(true);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
        } catch {
            // ignore
        }
    };

    const platformModules = [
        {
            href: "/studio",
            icon: QrCode,
            tag: pick("14 QR Types", "14 Tipe QR"),
            title: pick("Pro QR Studio", "QR Studio Pro"),
            desc: pick(
                "Create static or dynamic QR codes with contrast checks, live decoder verification, SVG/2048px PNG, A6 standee PDF, and A4 sticker sheets.",
                "Buat QR statis atau dinamis dengan cek kontras, verifikasi pemindai langsung, SVG/PNG 2048px, PDF standee A6, dan lembar stiker A4.",
            ),
        },
        {
            href: "/shorten",
            icon: Link2,
            tag: pick("Smart Links", "Link Cerdas"),
            title: pick("Smart URL Shortener", "Pemendek URL Cerdas"),
            desc: pick(
                "Shorten URLs with custom aliases, UTM campaign tags, password gates, click limits, scheduled expiry, and iOS/Android OS routing.",
                "Perpendek URL dengan alias kustom, tag UTM, kunci sandi, batas klik, kedaluwarsa terjadwal, serta routing otomatis iOS/Android.",
            ),
        },
        {
            href: "/track",
            icon: BarChart3,
            tag: pick("Analytics & Scan", "Analitik & Scan"),
            title: pick("Live Analytics & Scanner", "Analitik & Pemindai QR"),
            desc: pick(
                "Inspect 14-day scan graphs, device and country breakdowns, export CSV reports, update destinations, or decode QR codes via camera.",
                "Pantau grafik scan 14 hari, rincian perangkat dan negara, ekspor CSV, ubah tujuan link, atau pindai QR dari kamera secara privat.",
            ),
        },
        {
            href: "/bulk",
            icon: Archive,
            tag: pick("Up to 100 / ZIP", "Hingga 100 / ZIP"),
            title: pick("Bulk CSV-to-ZIP", "Generator CSV Massal"),
            desc: pick(
                "Batch-generate up to 100 print-ready PNG or vector SVG QR codes from CSV lines locally in your browser with a manifest CSV.",
                "Hasilkan hingga 100 QR code PNG atau SVG vektor siap cetak sekaligus dari daftar CSV secara lokal di browser lengkap dengan manifest.",
            ),
        },
        {
            href: "/qris",
            icon: Store,
            tag: pick("CRC-16 Verified", "Verifikasi CRC-16"),
            title: pick("QRIS Cashier Standee", "Pembuat Standee QRIS"),
            desc: pick(
                "Format official merchant QRIS images into crisp A6/A5 counter standees with EMVCo CRC-16 validation and byte-for-byte round-trip checks.",
                "Ubah gambar QRIS resmi menjadi kartu standee kasir A6/A5 yang tajam dengan validasi CRC-16 EMVCo dan verifikasi byte-for-byte.",
            ),
        },
        {
            href: "/ai",
            icon: Sparkles,
            tag: pick("QRQuick AI · Account", "QRQuick AI · Akun"),
            title: pick("QRQuick AI Studio", "QRQuick AI Studio"),
            desc: pick(
                "Sign in to extract vCard, WiFi, or Event details from photos, generate print-safe Brand-DNA palettes, and draft multi-channel UTM campaigns.",
                "Masuk akun untuk mengekstrak vCard, WiFi, atau jadwal acara dari foto, membuat palet Brand-DNA aman cetak, dan menyusun kampanye UTM multi-kanal.",
            ),
        },
    ];

    const quickTools = [
        { href: "/tools/wifi-qr", label: pick("WiFi QR Generator", "Generator QR WiFi") },
        { href: "/tools/whatsapp-qr", label: pick("WhatsApp QR Generator", "Generator QR WhatsApp") },
        { href: "/tools/vcard-qr", label: pick("vCard Contact QR", "QR Kontak vCard") },
        { href: "/tools/url-shortener", label: pick("Smart URL Shortener", "Pemendek URL Cerdas") },
        { href: "/tools/event-qr", label: pick("Calendar Event QR", "QR Jadwal Acara") },
    ];

    return (
        <div className="pb-10 sm:pb-16">
            {/* Editorial Split Hero */}
            <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-12">
                <div className="grid grid-cols-1 items-start gap-6 sm:gap-8 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                        <span className="inline-flex items-center gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--brand-accent)] sm:px-3 sm:text-xs">
                            {t.hero.badge}
                        </span>
                        <h1 className="mt-3 font-[family-name:var(--font-display)] text-[2.125rem] leading-[1.04] font-extrabold tracking-tight text-[var(--ink-primary)] sm:mt-4 sm:text-5xl lg:text-6xl">
                            {t.hero.title}
                        </h1>
                        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:mt-4 sm:text-base lg:text-lg">
                            {t.hero.subtitle}
                        </p>

                        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:mt-7 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                            <Link
                                href="/studio"
                                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] sm:w-auto"
                            >
                                <QrCode className="h-4 w-4" aria-hidden="true" />
                                {t.hero.ctaStudio}
                            </Link>
                            <Link
                                href="/shorten"
                                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] sm:w-auto"
                            >
                                <Link2 className="h-4 w-4" aria-hidden="true" />
                                {t.hero.ctaShorten}
                            </Link>
                            <Link
                                href="/ai"
                                className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[var(--brand-accent)] hover:underline sm:min-h-12 sm:w-auto"
                            >
                                <Sparkles className="h-4 w-4" aria-hidden="true" />
                                {t.hero.ctaAi}
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </div>

                        <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-4 text-xs sm:mt-8 sm:grid-cols-3 sm:pt-5">
                            <div>
                                <dt className="font-mono font-semibold text-[var(--ink-primary)]">
                                    {pick("Zero Hidden Redirects", "Tanpa Redirect Tersembunyi")}
                                </dt>
                                <dd className="mt-0.5 text-[var(--ink-secondary)]">
                                    {pick("Static QR codes stay offline forever.", "QR statis aktif permanen tanpa kedaluwarsa.")}
                                </dd>
                            </div>
                            <div>
                                <dt className="font-mono font-semibold text-[var(--ink-primary)]">
                                    {pick("Print-Shop Vector & PDF", "Vektor & PDF Siap Cetak")}
                                </dt>
                                <dd className="mt-0.5 text-[var(--ink-secondary)]">
                                    {pick("2048px PNG, SVG, A6 standees & A4 sheets.", "PNG 2048px, SVG, standee A6 & stiker A4.")}
                                </dd>
                            </div>
                            <div>
                                <dt className="font-mono font-semibold text-[var(--ink-primary)]">
                                    {pick("API & AI Agent Ready", "Siap API & AI Agent")}
                                </dt>
                                <dd className="mt-0.5 text-[var(--ink-secondary)]">
                                    {pick("REST API v1, /llms.txt & QRQuick AI.", "REST API v1, /llms.txt & QRQuick AI.")}
                                </dd>
                            </div>
                        </dl>
                    </div>

                    {/* Right Column: Instant Quick Shortener Proof Card */}
                    <div className="proof-frame rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs sm:p-6 lg:col-span-5">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                {t.quickShorten.title}
                            </h2>
                            <span className="rounded-md bg-[var(--brand-tint)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--brand-accent)]">
                                {pick("Free · Live", "Gratis · Aktif")}
                            </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {t.quickShorten.desc}
                        </p>

                        <form onSubmit={handleQuickShorten} noValidate className="mt-4 space-y-3">
                            <div>
                                <label htmlFor="home-quick-url" className="sr-only">
                                    {pick("Destination URL", "URL Tujuan")}
                                </label>
                                <input
                                    id="home-quick-url"
                                    type="url"
                                    inputMode="url"
                                    required
                                    className="qr-input text-sm"
                                    placeholder={t.quickShorten.placeholder}
                                    value={quickUrl}
                                    onChange={(e) => setQuickUrl(e.target.value)}
                                />
                            </div>
                            <div className="flex items-center">
                                <span className="inline-flex min-h-11 items-center rounded-l-lg border border-r-0 border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 font-mono text-xs text-[var(--ink-secondary)]">
                                    /
                                </span>
                                <label htmlFor="home-quick-alias" className="sr-only">
                                    {pick("Custom alias", "Alias kustom")}
                                </label>
                                <input
                                    id="home-quick-alias"
                                    type="text"
                                    className="qr-input rounded-l-none font-mono text-sm"
                                    placeholder={t.quickShorten.aliasPlaceholder}
                                    value={quickAlias}
                                    onChange={(e) => setQuickAlias(e.target.value)}
                                />
                            </div>

                            {error ? (
                                <p role="alert" className="text-xs font-medium text-[var(--status-danger)]">
                                    {error}
                                </p>
                            ) : null}

                            <button
                                type="submit"
                                disabled={loading}
                                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                            >
                                {loading ? (
                                    <>
                                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                        {t.quickShorten.working}
                                    </>
                                ) : (
                                    <>
                                        <Link2 className="h-4 w-4" aria-hidden="true" />
                                        {t.quickShorten.submit}
                                    </>
                                )}
                            </button>
                        </form>

                        {created ? (
                            <div className="animate-fade-slide-in mt-4 rounded-lg border border-[var(--status-good)] bg-[var(--status-good-bg)] p-3">
                                <div className="flex items-center gap-2">
                                    <a
                                        href={created.shortUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex min-w-0 flex-1 items-center gap-1 truncate font-mono text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                                    >
                                        <span className="truncate">{created.shortUrl}</span>
                                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    </a>
                                    <button
                                        type="button"
                                        onClick={handleCopy}
                                        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)]"
                                    >
                                        {copied ? (
                                            <Check className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                                        ) : (
                                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                        )}
                                        {copied ? pick("Copied", "Disalin") : pick("Copy", "Salin")}
                                    </button>
                                </div>
                                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <Link
                                        href={`/track?code=${encodeURIComponent(created.shortLink)}`}
                                        className="font-semibold text-[var(--brand-accent)] hover:underline"
                                    >
                                        {pick("Manage, analytics & password ->", "Kelola, analitik & kata sandi ->")}
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--ink-secondary)]">
                                <span>{pick("Need password gate or iOS/Android routing?", "Butuh sandi atau routing iOS/Android?")}</span>
                                <Link href="/shorten" className="font-semibold text-[var(--brand-accent)] hover:underline">
                                    {pick("Advanced ->", "Lanjutan ->")}
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* 6-Module Platform Capabilities Grid */}
            <section className="mx-auto mt-12 max-w-6xl px-4 sm:mt-16 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
                    <div className="max-w-2xl">
                        <h2 className="font-[family-name:var(--font-display)] text-[1.75rem] leading-[1.1] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                            {pick("One coherent platform from print desk to analytics", "Satu platform terpadu dari meja cetak hingga analitik")}
                        </h2>
                        <p className="mt-2 text-sm text-[var(--ink-secondary)] sm:text-base">
                            {pick(
                                "Every tool shares the same Optical Print Proof rigor, contrast safety, and instant zero-signup accessibility.",
                                "Setiap modul berbagi standar Optical Print Proof, validasi kontras cetak, dan akses instan tanpa daftar akun wajib.",
                            )}
                        </p>
                    </div>
                    <Link
                        href="/use-cases"
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--brand-accent)] hover:underline"
                    >
                        {pick("Explore industry use cases", "Lihat studi kasus industri")}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {platformModules.map((mod) => {
                        const Icon = mod.icon;
                        return (
                            <Link
                                key={mod.href}
                                href={mod.href}
                                className="card-hover group flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 hover:border-[var(--brand-solid)]"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--brand-tint)] text-[var(--brand-accent)]">
                                            <Icon className="h-5 w-5" aria-hidden="true" />
                                        </span>
                                        <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ink-secondary)]">
                                            {mod.tag}
                                        </span>
                                    </div>
                                    <h3 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-accent)]">
                                        {mod.title}
                                    </h3>
                                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                                        {mod.desc}
                                    </p>
                                </div>
                                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-accent)]">
                                    {pick("Open tool", "Buka alat")}
                                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                                </span>
                            </Link>
                        );
                    })}
                </div>
            </section>

            {/* Quick Dedicated Generators Strip */}
            <section className="mx-auto mt-10 max-w-6xl px-4 sm:mt-14 sm:px-6">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-center gap-2.5">
                            <Wifi className="h-5 w-5 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                                {pick("Dedicated Quick Generators", "Generator Khusus Siap Pakai")}
                            </h2>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                            {quickTools.map((item) => (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-center text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-solid)] hover:text-[var(--brand-accent)] sm:px-3.5"
                                >
                                    {item.label}
                                </Link>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Static vs Dynamic Transparency */}
            <HowItWorks />

            {/* GEO-Friendly Authoritative Summary & Specification Comparison */}
            <section className="mx-auto mt-12 max-w-6xl px-4 sm:mt-20 sm:px-6" aria-labelledby="what-is-qrquick">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-8">
                    <div className="max-w-3xl">
                        <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                            {pick("Platform Specification", "Spesifikasi Platform")}
                        </span>
                        <h2
                            id="what-is-qrquick"
                            className="mt-2 font-[family-name:var(--font-display)] text-[1.75rem] leading-[1.1] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl"
                        >
                            {pick("What is QRQuick?", "Apa itu QRQuick?")}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
                            {pick(
                                "QRQuick is an ad-free, print-first QR code studio and smart URL shortener built around Optical Print Proof engineering. Unlike paywalled QR generators that hijack free prints behind expiring redirects, QRQuick generates 100% permanent offline static QR codes for 14 formats, offers opt-in dynamic short links with 14-day analytics and iOS/Android routing, verifies Indonesian QRIS standees with EMVCo CRC-16/CCITT-FALSE checksums, exports up to 100 bulk QR codes to ZIP locally, and provides account-protected QRQuick AI tools.",
                                "QRQuick adalah studio QR code siap cetak dan pemendek URL cerdas bebas iklan yang dibangun dengan prinsip Optical Print Proof. Berbeda dari generator QR berbayar yang menonaktifkan cetakan gratis lewat redirect sementara, QRQuick menghasilkan QR statis offline permanen untuk 14 format, menyediakan short link dinamis opsional dengan analitik 14 hari dan routing iOS/Android, memverifikasi standee QRIS Indonesia dengan checksum EMVCo CRC-16/CCITT-FALSE, mengekspor hingga 100 QR massal ke ZIP secara lokal, dan menghadirkan QRQuick AI khusus akun terdaftar.",
                            )}
                        </p>
                    </div>

                    {/* Mobile Stacked Comparison Cards (zero sideways table scroll) */}
                    <div className="mt-5 space-y-3 md:hidden">
                        {[
                            {
                                title: pick("Static QR permanence", "Keabadian QR Statis"),
                                ours: pick("100% direct offline payload, never expires", "100% payload offline langsung, tidak pernah kedaluwarsa"),
                                others: pick("Often wrapped in trial redirects that break after 14 days", "Sering dibungkus redirect uji coba yang mati setelah 14 hari"),
                            },
                            {
                                title: pick("Print-ready exports", "Ekspor siap cetak"),
                                ours: pick("2048px PNG, vector SVG, WEBP, A6 Standee PDF, A4 12-up sheet", "PNG 2048px, SVG vektor, WEBP, PDF Standee A6, Stiker A4"),
                                others: pick("Vector SVG and print PDF locked behind monthly paywalls", "SVG vektor dan PDF cetak dikunci di balik langganan bulanan"),
                            },
                            {
                                title: pick("QRIS payment safety", "Keamanan pembayaran QRIS"),
                                ours: pick("Client-side EMVCo CRC-16 + byte-for-byte round-trip lock", "EMVCo CRC-16 lokal + kunci verifikasi round-trip byte-per-byte"),
                                others: pick("Not supported or modifies payment QR without verification", "Tidak didukung atau berisiko merusak string QRIS"),
                            },
                            {
                                title: pick("AI design & extraction", "AI desain & ekstraksi"),
                                ours: pick("QRQuick AI (Photo-to-QR, Brand-DNA, UTM) free for signed-in accounts", "QRQuick AI (Foto ke QR, Brand-DNA, UTM) gratis untuk akun terdaftar"),
                                others: pick("No optical contrast guarantee or requires paid add-on", "Tanpa jaminan kontras optik atau mewajibkan biaya tambahan"),
                            },
                        ].map((row) => (
                            <div key={row.title} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                                <p className="font-semibold text-[var(--ink-primary)]">{row.title}</p>
                                <div className="mt-2 space-y-1.5">
                                    <p className="font-medium text-[var(--status-good)]">
                                        <span className="font-mono uppercase text-[var(--brand-accent)]">QRQuick: </span>
                                        {row.ours}
                                    </p>
                                    <p className="text-[var(--ink-secondary)]">
                                        <span className="font-semibold">{pick("Others: ", "Lainnya: ")}</span>
                                        {row.others}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Tablet & Desktop Comparison Table */}
                    <div className="mt-6 hidden overflow-x-auto rounded-xl border border-[var(--border-hairline)] md:block">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                                <tr>
                                    <th className="px-4 py-3 font-semibold">{pick("Capability", "Kemampuan")}</th>
                                    <th className="px-4 py-3 font-semibold text-[var(--brand-accent)]">QRQuick</th>
                                    <th className="px-4 py-3 font-semibold">{pick("Typical Freemium QR Sites", "Situs QR Freemium Umum")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border-hairline)] text-[var(--ink-secondary)]">
                                <tr>
                                    <td className="px-4 py-3 font-medium text-[var(--ink-primary)]">
                                        {pick("Static QR permanence", "Keabadian QR Statis")}
                                    </td>
                                    <td className="px-4 py-3 font-medium text-[var(--status-good)]">
                                        {pick("100% direct offline payload, never expires", "100% payload offline langsung, tidak pernah kedaluwarsa")}
                                    </td>
                                    <td className="px-4 py-3">
                                        {pick("Often wrapped in trial redirects that break after 14 days", "Sering dibungkus redirect uji coba yang mati setelah 14 hari")}
                                    </td>
                                </tr>
                                <tr>
                                    <td className="px-4 py-3 font-medium text-[var(--ink-primary)]">
                                        {pick("Print-ready exports", "Ekspor siap cetak")}
                                    </td>
                                    <td className="px-4 py-3 font-medium text-[var(--status-good)]">
                                        {pick("2048px PNG, vector SVG, WEBP, A6 Standee PDF, A4 12-up sheet", "PNG 2048px, SVG vektor, WEBP, PDF Standee A6, Stiker A4")}
                                    </td>
                                    <td className="px-4 py-3">
                                        {pick("Vector SVG and print PDF locked behind monthly paywalls", "SVG vektor dan PDF cetak dikunci di balik langganan bulanan")}
                                    </td>
                                </tr>
                                <tr>
                                    <td className="px-4 py-3 font-medium text-[var(--ink-primary)]">
                                        {pick("QRIS payment safety", "Keamanan pembayaran QRIS")}
                                    </td>
                                    <td className="px-4 py-3 font-medium text-[var(--status-good)]">
                                        {pick("Client-side EMVCo CRC-16 + byte-for-byte round-trip lock", "EMVCo CRC-16 lokal + kunci verifikasi round-trip byte-per-byte")}
                                    </td>
                                    <td className="px-4 py-3">
                                        {pick("Not supported or modifies payment QR without verification", "Tidak didukung atau berisiko merusak string QRIS")}
                                    </td>
                                </tr>
                                <tr>
                                    <td className="px-4 py-3 font-medium text-[var(--ink-primary)]">
                                        {pick("AI design & extraction", "AI desain & ekstraksi")}
                                    </td>
                                    <td className="px-4 py-3 font-medium text-[var(--status-good)]">
                                        {pick("QRQuick AI (Photo-to-QR, Brand-DNA, UTM) free for signed-in accounts", "QRQuick AI (Foto ke QR, Brand-DNA, UTM) gratis untuk akun terdaftar")}
                                    </td>
                                    <td className="px-4 py-3">
                                        {pick("No optical contrast guarantee or requires paid add-on", "Tanpa jaminan kontras optik atau mewajibkan biaya tambahan")}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            {/* Developers & Trust Strip */}
            <section className="mx-auto mt-12 max-w-6xl px-4 sm:mt-20 sm:px-6">
                <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                        <Code2 className="h-6 w-6 text-[var(--brand-accent)]" aria-hidden="true" />
                        <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Built for Developers & AI Agents", "Dirancang untuk Developer & AI Agent")}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                            {pick(
                                "Create and inspect trackable short links via clean JSON REST endpoints, check uptime at /api/health, and discover capabilities via /llms.txt.",
                                "Buat dan pantau short link lewat REST API JSON yang rapi, cek kesehatan sistem di /api/health, serta dokumentasi ramah AI di /llms.txt.",
                            )}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <Link
                                href="/developers"
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[var(--ink-primary)] px-4 text-xs font-semibold text-[var(--bg-surface)] hover:opacity-90"
                            >
                                {pick("Read API Docs", "Baca Dokumentasi API")}
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                            <a
                                href="/llms.txt"
                                className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-strong)] px-4 font-mono text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                /llms.txt
                            </a>
                        </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                        <ShieldCheck className="h-6 w-6 text-[var(--status-good)]" aria-hidden="true" />
                        <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Security-First Architecture", "Arsitektur Mengutamakan Keamanan")}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                            {pick(
                                "Strict SSRF/XSS URL filtering, scrypt password hashing, SHA-256 edit tokens, daily salted visitor hashing (no raw IPs), and GDPR / UU PDP alignment.",
                                "Filter URL anti-SSRF/XSS ketat, hashing sandi scrypt, token edit SHA-256, pencatatan pengunjung tanpa IP mentah, dan selaras GDPR / UU PDP.",
                            )}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <Link
                                href="/security"
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                {pick("Security Architecture", "Arsitektur Keamanan")}
                            </Link>
                            <Link
                                href="/pricing"
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                            >
                                {pick("See Free vs Pro Roadmap ->", "Lihat Paket Gratis & Roadmap Pro ->")}
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ */}
            <AccordionComponent />
        </div>
    );
}
