"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    BarChart3,
    Check,
    ChevronDown,
    ChevronUp,
    Copy,
    Download,
    ExternalLink,
    Link2,
    Lock,
    RefreshCw,
    ShieldCheck,
    Smartphone,
} from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { addHistoryEntry } from "@/features/qr-studio/history-store";
import { appendUtmParams, normalizeUrlInput } from "@/lib/url-validation";

export default function ShortenerWorkspace({ compact = false }) {
    const { pick } = useLang();

    const [longUrl, setLongUrl] = useState("");
    const [customSlug, setCustomSlug] = useState("");
    const [label, setLabel] = useState("");
    const [showUtm, setShowUtm] = useState(false);
    const [utm, setUtm] = useState({ source: "", medium: "", campaign: "" });

    const [showControls, setShowControls] = useState(false);
    const [expiresAt, setExpiresAt] = useState("");
    const [maxClicks, setMaxClicks] = useState("");
    const [password, setPassword] = useState("");
    const [iosUrl, setIosUrl] = useState("");
    const [androidUrl, setAndroidUrl] = useState("");

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [result, setResult] = useState(null);
    const [copied, setCopied] = useState(false);

    const qrMountRef = useRef(null);
    const qrInstanceRef = useRef(null);

    // Optional one-shot handoff from AI Campaign Planner (/ai -> /shorten)
    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (!active || typeof window === "undefined") return;
            try {
                const raw = sessionStorage.getItem("qrquick_shortener_handoff");
                if (!raw) return;
                sessionStorage.removeItem("qrquick_shortener_handoff");
                const handoff = JSON.parse(raw);
                if (handoff.longUrl) setLongUrl(handoff.longUrl);
                if (handoff.customSlug) setCustomSlug(handoff.customSlug);
                if (handoff.label) setLabel(handoff.label);
            } catch {
                // ignore corrupt handoff
            }
        });
        return () => {
            active = false;
        };
    }, []);

    // Render companion QR code whenever a short link is created
    useEffect(() => {
        if (!result?.shortUrl || !qrMountRef.current) return;
        let cancelled = false;
        import("qr-code-styling").then(({ default: QRCodeStyling }) => {
            if (cancelled || !qrMountRef.current) return;
            const instance = new QRCodeStyling({
                width: 196,
                height: 196,
                type: "canvas",
                data: result.shortUrl,
                margin: 8,
                qrOptions: { errorCorrectionLevel: "M" },
                dotsOptions: { color: "#141413", type: "rounded" },
                cornersSquareOptions: { color: "#1D4ED8", type: "extra-rounded" },
                cornersDotOptions: { color: "#1D4ED8", type: "dot" },
                backgroundOptions: { color: "#FFFFFF" },
            });
            qrInstanceRef.current = instance;
            qrMountRef.current.replaceChildren();
            instance.append(qrMountRef.current);
        });
        return () => {
            cancelled = true;
        };
    }, [result]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError(null);

        const normalized = normalizeUrlInput(longUrl, { allowImplicitHttps: true });
        if (!normalized) {
            setError(pick("Please enter a valid destination URL.", "Masukkan URL tujuan yang valid."));
            return;
        }

        const finalTarget = appendUtmParams(normalized, utm);

        setIsSubmitting(true);
        try {
            const payload = {
                longLink: finalTarget,
                customSlug: customSlug.trim() || undefined,
                qrType: "shortener",
                label: label.trim() || undefined,
                expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
                maxClicks: maxClicks ? Number.parseInt(maxClicks, 10) : undefined,
                password: password.trim() || undefined,
                iosUrl: iosUrl.trim() || undefined,
                androidUrl: androidUrl.trim() || undefined,
            };

            const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await res.json();

            if (!res.ok) {
                setError(data?.message || pick("Could not shorten this link.", "Gagal memperpendek link ini."));
                return;
            }

            const shortUrl = `${window.location.origin}/${data.shortLink}`;
            const fullResult = { ...data, shortUrl };
            setResult(fullResult);

            addHistoryEntry({
                id: data.id,
                qrType: "url",
                mode: "dynamic",
                shortLink: data.shortLink,
                editToken: data.editToken,
                label: data.label,
                encodedValue: shortUrl,
                longLink: data.longLink,
                isActive: data.isActive,
                createdAt: data.createdAt,
            });
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setError(pick("Request timed out. Please try again.", "Permintaan habis waktu. Silakan coba lagi."));
            } else {
                setError(pick("Could not connect to the link service.", "Tidak dapat terhubung ke layanan short link."));
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCopy = async () => {
        if (!result?.shortUrl) return;
        try {
            await navigator.clipboard.writeText(result.shortUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // ignore
        }
    };

    const handleDownloadQr = async (ext) => {
        if (!result?.shortUrl) return;
        const { default: QRCodeStyling } = await import("qr-code-styling");
        const instance = new QRCodeStyling({
            width: 1024,
            height: 1024,
            type: ext === "svg" ? "svg" : "canvas",
            data: result.shortUrl,
            margin: 32,
            qrOptions: { errorCorrectionLevel: "M" },
            dotsOptions: { color: "#141413", type: "rounded" },
            cornersSquareOptions: { color: "#1D4ED8", type: "extra-rounded" },
            cornersDotOptions: { color: "#1D4ED8", type: "dot" },
            backgroundOptions: { color: "#FFFFFF" },
        });
        await instance.download({ extension: ext, name: `qrquick-${result.shortLink}` });
    };

    return (
        <div className={`grid grid-cols-1 gap-6 ${compact ? "" : "lg:grid-cols-[minmax(0,1fr)_360px]"}`}>
            {/* Left Form */}
            <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
            >
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <label htmlFor="shortener-url" className="block text-sm font-semibold text-[var(--ink-primary)]">
                            {pick("Destination URL", "URL Tujuan")} <span className="text-[var(--status-danger)]">*</span>
                        </label>
                        <input
                            id="shortener-url"
                            type="url"
                            inputMode="url"
                            required
                            className="qr-input"
                            placeholder={pick("https://yourbrand.com/launch-offer", "https://tokomu.id/promo-spesial")}
                            value={longUrl}
                            onChange={(e) => setLongUrl(e.target.value)}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <label htmlFor="shortener-slug" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Custom alias (optional)", "Alias kustom (opsional)")}
                            </label>
                            <div className="flex items-center">
                                <span className="inline-flex min-h-11 items-center rounded-l-lg border border-r-0 border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 font-mono text-xs text-[var(--ink-secondary)]">
                                    /
                                </span>
                                <input
                                    id="shortener-slug"
                                    type="text"
                                    className="qr-input rounded-l-none font-mono text-sm"
                                    placeholder="promo-2026"
                                    value={customSlug}
                                    onChange={(e) => setCustomSlug(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="shortener-label" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Campaign label (optional)", "Label kampanye (opsional)")}
                            </label>
                            <input
                                id="shortener-label"
                                type="text"
                                className="qr-input"
                                placeholder={pick("Instagram Bio Link", "Link Bio Instagram")}
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* UTM Builder Accordion */}
                    <div className="border-t border-[var(--border-hairline)] pt-3">
                        <button
                            type="button"
                            onClick={() => setShowUtm((v) => !v)}
                            aria-expanded={showUtm}
                            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--brand-accent)] hover:underline"
                        >
                            {showUtm ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            {pick("UTM Campaign Builder (optional)", "Pembuat Parameter UTM (opsional)")}
                        </button>
                        {showUtm ? (
                            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div className="space-y-1">
                                    <label htmlFor="sh-utm-src" className="block text-xs font-medium text-[var(--ink-secondary)]">
                                        utm_source
                                    </label>
                                    <input
                                        id="sh-utm-src"
                                        type="text"
                                        className="qr-input text-sm"
                                        placeholder="instagram"
                                        value={utm.source}
                                        onChange={(e) => setUtm((u) => ({ ...u, source: e.target.value }))}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label htmlFor="sh-utm-med" className="block text-xs font-medium text-[var(--ink-secondary)]">
                                        utm_medium
                                    </label>
                                    <input
                                        id="sh-utm-med"
                                        type="text"
                                        className="qr-input text-sm"
                                        placeholder="social"
                                        value={utm.medium}
                                        onChange={(e) => setUtm((u) => ({ ...u, medium: e.target.value }))}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label htmlFor="sh-utm-cmp" className="block text-xs font-medium text-[var(--ink-secondary)]">
                                        utm_campaign
                                    </label>
                                    <input
                                        id="sh-utm-cmp"
                                        type="text"
                                        className="qr-input text-sm"
                                        placeholder="q4-sale"
                                        value={utm.campaign}
                                        onChange={(e) => setUtm((u) => ({ ...u, campaign: e.target.value }))}
                                    />
                                </div>
                            </div>
                        ) : null}
                    </div>

                    {/* Smart Controls: Password, Expiry, Max Clicks, iOS/Android Device Routing */}
                    {!compact ? (
                        <div className="border-t border-[var(--border-hairline)] pt-3">
                            <button
                                type="button"
                                onClick={() => setShowControls((v) => !v)}
                                aria-expanded={showControls}
                                className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--brand-accent)] hover:underline"
                            >
                                {showControls ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                {pick(
                                    "Smart Routing, Password Gate & Limits (optional)",
                                    "Routing Perangkat, Kata Sandi & Batas Klik (opsional)",
                                )}
                            </button>

                            {showControls ? (
                                <div className="mt-3 space-y-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                        <div className="space-y-1">
                                            <label htmlFor="sh-password" className="block text-xs font-medium text-[var(--ink-primary)]">
                                                {pick("Link Password (min 4 chars)", "Kata Sandi Link (min 4 karakter)")}
                                            </label>
                                            <input
                                                id="sh-password"
                                                type="password"
                                                autoComplete="new-password"
                                                className="qr-input text-sm"
                                                placeholder="Optional"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="sh-max-clicks" className="block text-xs font-medium text-[var(--ink-primary)]">
                                                {pick("Max Click Limit", "Batas Maksimal Klik")}
                                            </label>
                                            <input
                                                id="sh-max-clicks"
                                                type="number"
                                                min={1}
                                                max={1000000}
                                                className="qr-input text-sm tabular-nums"
                                                placeholder="e.g. 500"
                                                value={maxClicks}
                                                onChange={(e) => setMaxClicks(e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="sh-expires" className="block text-xs font-medium text-[var(--ink-primary)]">
                                                {pick("Expiration Date", "Tanggal Kedaluwarsa")}
                                            </label>
                                            <input
                                                id="sh-expires"
                                                type="datetime-local"
                                                className="qr-input text-sm"
                                                value={expiresAt}
                                                onChange={(e) => setExpiresAt(e.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <label htmlFor="sh-ios-url" className="block text-xs font-medium text-[var(--ink-primary)]">
                                                {pick("iOS Destination Override (App Store / iPhone)", "URL Khusus iOS (App Store / iPhone)")}
                                            </label>
                                            <input
                                                id="sh-ios-url"
                                                type="url"
                                                className="qr-input text-sm"
                                                placeholder="https://apps.apple.com/app/..."
                                                value={iosUrl}
                                                onChange={(e) => setIosUrl(e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="sh-android-url" className="block text-xs font-medium text-[var(--ink-primary)]">
                                                {pick("Android Destination Override (Play Store)", "URL Khusus Android (Play Store)")}
                                            </label>
                                            <input
                                                id="sh-android-url"
                                                type="url"
                                                className="qr-input text-sm"
                                                placeholder="https://play.google.com/store/apps/..."
                                                value={androidUrl}
                                                onChange={(e) => setAndroidUrl(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    ) : null}

                    {error ? (
                        <div
                            role="alert"
                            className="rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger)]"
                        >
                            {error}
                        </div>
                    ) : null}

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                    >
                        {isSubmitting ? (
                            <>
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                {pick("Creating short link...", "Membuat short link...")}
                            </>
                        ) : (
                            <>
                                <Link2 className="h-4 w-4" aria-hidden="true" />
                                {pick("Shorten Link & Generate QR", "Perpendek Link & Buat QR")}
                            </>
                        )}
                    </button>
                </div>
            </form>

            {/* Right Result Proof Card */}
            <aside className="proof-frame rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("Short Link Proof", "Hasil Short Link")}
                    </h2>
                    <span className="rounded-md bg-[var(--brand-tint)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--brand-accent)]">
                        {result ? pick("Live", "Aktif") : pick("Ready", "Siap")}
                    </span>
                </div>

                {result ? (
                    <div className="mt-4 space-y-4">
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">
                                {pick("Your trackable short URL", "Short URL Anda yang dapat dilacak")}
                            </p>
                            <div className="mt-1.5 flex items-center gap-2">
                                <a
                                    href={result.shortUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex min-w-0 flex-1 items-center gap-1 truncate font-mono text-sm font-semibold text-[var(--brand-accent)] hover:underline"
                                >
                                    <span className="truncate">{result.shortUrl}</span>
                                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                </a>
                                <button
                                    type="button"
                                    onClick={handleCopy}
                                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]"
                                >
                                    {copied ? (
                                        <Check className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                                    ) : (
                                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                    {copied ? pick("Copied", "Disalin") : pick("Copy", "Salin")}
                                </button>
                            </div>

                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {result.hasPassword ? (
                                    <span className="inline-flex items-center gap-1 rounded bg-[var(--brand-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-accent)]">
                                        <Lock className="h-3 w-3" aria-hidden="true" />
                                        {pick("Password Gate", "Terkunci Sandi")}
                                    </span>
                                ) : null}
                                {result.maxClicks ? (
                                    <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)]">
                                        Max {result.maxClicks}
                                    </span>
                                ) : null}
                                {result.iosUrl || result.androidUrl ? (
                                    <span className="inline-flex items-center gap-1 rounded bg-[var(--status-good-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-good)]">
                                        <Smartphone className="h-3 w-3" aria-hidden="true" />
                                        {pick("Smart OS Routing", "Routing OS")}
                                    </span>
                                ) : null}
                            </div>
                        </div>

                        <div className="qr-paper-mat flex flex-col items-center rounded-xl border p-4">
                            <div ref={qrMountRef} className="flex min-h-[196px] min-w-[196px] items-center justify-center" />
                            <div className="mt-3 grid w-full grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleDownloadQr("png")}
                                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#141413] px-3 text-xs font-semibold text-white hover:opacity-90"
                                >
                                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                    PNG 1024px
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDownloadQr("svg")}
                                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#76736B] bg-white px-3 text-xs font-semibold text-[#141413] hover:bg-[#F7F6F2]"
                                >
                                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                    SVG
                                </button>
                            </div>
                        </div>

                        <Link
                            href={`/track?code=${encodeURIComponent(result.shortLink)}`}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                            <BarChart3 className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
                            {pick("Open Live Analytics & Edit Destination", "Buka Analitik Langsung & Ubah Tujuan")}
                        </Link>
                    </div>
                ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-6 text-center">
                        <ShieldCheck className="mx-auto h-8 w-8 text-[var(--brand-accent)]" aria-hidden="true" />
                        <p className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
                            {pick("Instant Short Link + Companion QR", "Short Link Instan + QR Pendamping")}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {pick(
                                "Every short link includes private edit-token management saved to your browser, optional iOS/Android routing, and real-time scan analytics.",
                                "Setiap short link dilengkapi token edit privat di browser Anda, opsi routing iOS/Android, dan analitik klik real-time.",
                            )}
                        </p>
                    </div>
                )}
            </aside>
        </div>
    );
}
