"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowRight,
    Camera,
    CheckCircle2,
    Lock,
    Palette,
    RefreshCw,
    ShieldAlert,
    Sparkles,
    Target,
    Upload,
} from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

const MAX_AI_IMAGE_DIM = 1600;
const ALLOWED_AI_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

async function compressPhotoForAi(file) {
    // Downscale large camera photos client-side so base64 JSON stays well under Vercel's 4.5 MB limit
    try {
        const bitmap = await createImageBitmap(file);
        const maxSide = Math.max(bitmap.width, bitmap.height);
        const scale = maxSide > MAX_AI_IMAGE_DIM ? MAX_AI_IMAGE_DIM / maxSide : 1;
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();

        // Use JPEG 0.85 for photos/large images to keep payload compact and crisp for OCR
        const outputMime = file.type === "image/png" && file.size < 900_000 ? "image/png" : "image/jpeg";
        const dataUrl = outputMime === "image/jpeg" ? canvas.toDataURL("image/jpeg", 0.85) : canvas.toDataURL("image/png");
        return { dataUrl, mimeType: outputMime };
    } catch {
        const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Could not read file."));
            reader.readAsDataURL(file);
        });
        return { dataUrl, mimeType: file.type };
    }
}

export default function AiStudioWorkspace() {
    const router = useRouter();
    const { lang, pick } = useLang();

    const [status, setStatus] = useState({ loaded: false, configured: false, limits: { perMinute: 8, perDay: 40 } });
    const [activeTab, setActiveTab] = useState("extract");
    const tabRefs = useRef({});
    const tabIds = ["extract", "brand", "campaign"];

    // Tab 1: Photo-to-QR Magic
    const [extractKind, setExtractKind] = useState("vcard");
    const [extractFile, setExtractFile] = useState(null);
    const [extractResult, setExtractResult] = useState(null);

    // Tab 2: Brand-DNA Auto-Styler
    const [brandName, setBrandName] = useState("");
    const [industry, setIndustry] = useState("");
    const [customMood, setCustomMood] = useState("");
    const [moodTouched, setMoodTouched] = useState(false);
    const [brandResult, setBrandResult] = useState(null);

    // Tab 3: Campaign & UTM Planner
    const [baseUrl, setBaseUrl] = useState("");
    const [brief, setBrief] = useState("");
    const [campaignResult, setCampaignResult] = useState(null);

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const defaultMood = pick("clean, modern, trustworthy", "bersih, modern, terpercaya");
    const activeMood = moodTouched ? customMood : defaultMood;

    const handleTabKeyDown = (event, currentIndex) => {
        let nextIndex = null;
        if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabIds.length;
        else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabIds.length) % tabIds.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabIds.length - 1;

        if (nextIndex !== null) {
            event.preventDefault();
            const nextId = tabIds[nextIndex];
            setActiveTab(nextId);
            setError(null);
            tabRefs.current[nextId]?.focus();
        }
    };

    useEffect(() => {
        let active = true;
        fetch("/api/ai/status")
            .then((r) => safeReadJson(r))
            .then((data) => {
                if (!active) return;
                setStatus({
                    loaded: true,
                    configured: Boolean(data?.configured),
                    models: data?.models || {},
                    limits: data?.limits || { perMinute: 8, perDay: 40 },
                });
            })
            .catch(() => {
                if (active) setStatus((s) => ({ ...s, loaded: true }));
            });
        return () => {
            active = false;
        };
    }, []);

    const handleExtract = async (event) => {
        event.preventDefault();
        setError(null);
        if (!extractFile) {
            setError(pick("Choose a photo first (PNG, JPG, or WEBP).", "Pilih foto terlebih dahulu (PNG, JPG, atau WEBP)."));
            return;
        }
        if (!ALLOWED_AI_MIMES.has(extractFile.type)) {
            setError(pick("Only PNG, JPG, or WEBP photos are supported.", "Hanya foto PNG, JPG, atau WEBP yang didukung."));
            return;
        }
        if (extractFile.size > 10 * 1024 * 1024) {
            setError(pick("Image must be 10 MB or smaller.", "Ukuran gambar maksimal 10 MB."));
            return;
        }

        setIsLoading(true);
        try {
            const { dataUrl, mimeType } = await compressPhotoForAi(extractFile);
            if (dataUrl.length > 4_100_000) {
                setError(
                    pick(
                        "Compressed photo is still too large. Please crop or choose a smaller image.",
                        "Foto setelah kompresi masih terlalu besar. Potong atau pilih gambar yang lebih kecil.",
                    ),
                );
                return;
            }

            const res = await fetch("/api/ai/extract", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    kind: extractKind,
                    mimeType,
                    imageBase64: dataUrl,
                }),
                signal: AbortSignal.timeout(25_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok || !data?.data) {
                setError(
                    data?.message ||
                        pick("Extraction failed. Please try another photo.", "Ekstraksi gagal. Silakan coba foto lain."),
                );
                return;
            }
            setExtractResult(data);
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setError(
                    pick(
                        "AI extraction timed out. Please try again with a clearer photo.",
                        "Ekstraksi AI habis waktu. Silakan coba lagi dengan foto yang lebih jelas.",
                    ),
                );
            } else {
                setError(pick("Could not reach the AI extraction endpoint.", "Tidak dapat menghubungi layanan ekstraksi AI."));
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleBrandStyle = async (event) => {
        event.preventDefault();
        setError(null);
        if (!brandName.trim() || !industry.trim()) {
            setError(pick("Enter both your brand name and industry.", "Masukkan nama brand dan bidang usaha Anda."));
            return;
        }

        setIsLoading(true);
        try {
            const res = await fetch("/api/ai/brand-style", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    brandName,
                    industry,
                    mood: activeMood,
                    language: lang,
                }),
                signal: AbortSignal.timeout(22_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok || !data?.style) {
                setError(
                    data?.message ||
                        pick("Style generation failed. Please try again.", "Pembuatan gaya gagal. Silakan coba lagi."),
                );
                return;
            }
            setBrandResult(data);
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setError(pick("AI request timed out. Please try again.", "Permintaan AI habis waktu. Silakan coba lagi."));
            } else {
                setError(pick("Could not reach the Brand-DNA endpoint.", "Tidak dapat menghubungi layanan Brand-DNA AI."));
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleCampaign = async (event) => {
        event.preventDefault();
        setError(null);
        if (!baseUrl.trim() || brief.trim().length < 8) {
            setError(
                pick(
                    "Enter a valid destination URL and a short campaign brief (min 8 characters).",
                    "Masukkan URL tujuan yang valid dan ringkasan kampanye singkat (min 8 karakter).",
                ),
            );
            return;
        }

        setIsLoading(true);
        try {
            const res = await fetch("/api/ai/campaign", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    baseUrl,
                    brief,
                    language: lang,
                }),
                signal: AbortSignal.timeout(22_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok || !data?.items) {
                setError(
                    data?.message ||
                        pick("Campaign draft failed. Please try again.", "Penyusunan draf kampanye gagal. Silakan coba lagi."),
                );
                return;
            }
            setCampaignResult(data);
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setError(pick("AI request timed out. Please try again.", "Permintaan AI habis waktu. Silakan coba lagi."));
            } else {
                setError(pick("Could not reach the Campaign Planner endpoint.", "Tidak dapat menghubungi layanan AI Campaign Planner."));
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handoffToStudio = (payload) => {
        try {
            sessionStorage.setItem("qrquick_studio_handoff", JSON.stringify(payload));
        } catch {
            // ignore
        }
        router.push("/studio");
    };

    const handoffToShortener = (item) => {
        try {
            sessionStorage.setItem(
                "qrquick_shortener_handoff",
                JSON.stringify({
                    longUrl: item.destinationUrl,
                    customSlug: item.alias,
                    label: `${campaignResult?.campaignName || "Campaign"} - ${item.channel}`,
                }),
            );
        } catch {
            // ignore
        }
        router.push("/shorten");
    };

    const tabs = [
        { id: "extract", label: pick("Photo-to-QR Vision", "Foto ke QR (Vision)"), icon: Camera },
        { id: "brand", label: pick("Brand-DNA Styler", "Gaya Brand-DNA"), icon: Palette },
        { id: "campaign", label: pick("Campaign & UTM Planner", "Perencana Kampanye & UTM"), icon: Target },
    ];

    return (
        <div className="space-y-6">
            {/* Security & Server Status Banner */}
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-xs font-semibold ${
                                    status.configured
                                        ? "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                        : "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                                }`}
                            >
                                {status.configured ? (
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                {!status.loaded
                                    ? pick("Checking AI status...", "Memeriksa status AI...")
                                    : status.configured
                                      ? pick("Server Gemini AI Active", "Server Gemini AI Aktif")
                                      : pick("Server GEMINI_API_KEY Not Yet Configured", "GEMINI_API_KEY Server Belum Diatur")}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs text-[var(--ink-secondary)]">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                {pick("Zero BYOK · Server-Managed Key", "Tanpa BYOK · Kunci Aman di Server")}
                            </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {status.configured
                                ? pick(
                                      `Protected by per-IP rate limits (${status.limits.perMinute}/min, ${status.limits.perDay}/day), binary image checks, prompt-injection fencing, and draft-only suggestions (no automatic database writes).`,
                                      `Dilindungi batas kecepatan per IP (${status.limits.perMinute}/menit, ${status.limits.perDay}/hari), validasi biner gambar, proteksi prompt-injection, dan mode draf saja tanpa mengubah database otomatis.`,
                                  )
                                : pick(
                                      "AI endpoints are hardened and ready. To activate live Gemini inference, add GEMINI_API_KEY in your Vercel Environment Variables (never exposed to browsers).",
                                      "Endpoint AI sudah siap dan diamankan. Untuk mengaktifkan inferensi Gemini secara langsung, tambahkan GEMINI_API_KEY di Vercel Environment Variables (tidak pernah dibuka ke browser).",
                                  )}
                        </p>
                    </div>
                </div>
            </div>

            {/* Mode Tabs (WAI-ARIA Roving Tabindex) */}
            <div
                role="tablist"
                aria-label={pick("Gemini AI Studio tools", "Alat Gemini AI Studio")}
                className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5"
            >
                {tabs.map((tab, index) => {
                    const Icon = tab.icon;
                    const selected = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            id={`ai-tab-${tab.id}`}
                            ref={(el) => {
                                tabRefs.current[tab.id] = el;
                            }}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            aria-controls={`ai-panel-${tab.id}`}
                            tabIndex={selected ? 0 : -1}
                            onKeyDown={(e) => handleTabKeyDown(e, index)}
                            onClick={() => {
                                setActiveTab(tab.id);
                                setError(null);
                            }}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
                                selected
                                    ? "bg-[var(--brand-solid)] text-white"
                                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            }`}
                        >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {error ? (
                <div
                    role="alert"
                    className="rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
                >
                    {error}
                </div>
            ) : null}

            {/* Tab 1: Photo-to-QR */}
            {activeTab === "extract" ? (
                <div
                    id="ai-panel-extract"
                    role="tabpanel"
                    aria-labelledby="ai-tab-extract"
                    className="grid grid-cols-1 gap-6 lg:grid-cols-2"
                >
                    <form
                        onSubmit={handleExtract}
                        className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
                    >
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Extract QR Data from a Photo", "Ekstrak Data QR dari Foto")}
                        </h2>
                        <p className="text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Upload a photo of a business card, WiFi router sticker, or event flyer. Gemini Vision reads the fields so you can launch QR Studio in one click.",
                                "Unggah foto kartu nama, stiker WiFi router, atau poster acara. Gemini Vision mengekstrak datanya agar siap dibuka di QR Studio dalam satu klik.",
                            )}
                        </p>

                        <div className="space-y-1.5">
                            <label htmlFor="ai-extract-kind" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Document Type", "Jenis Dokumen")}
                            </label>
                            <select
                                id="ai-extract-kind"
                                className="qr-input"
                                value={extractKind}
                                onChange={(e) => setExtractKind(e.target.value)}
                            >
                                <option value="vcard">{pick("Business Card -> vCard Contact QR", "Kartu Nama -> QR Kontak vCard")}</option>
                                <option value="wifi">{pick("Router Label / Sign -> WiFi QR", "Label Router / Papan -> QR WiFi")}</option>
                                <option value="event">{pick("Event Poster / Ticket -> Calendar Event QR", "Poster / Tiket Acara -> QR Event Kalender")}</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <p className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Photo (PNG, JPG, WEBP, auto-optimized)", "Foto (PNG, JPG, WEBP, dioptimalkan otomatis)")}
                            </p>
                            <label
                                htmlFor="ai-photo-input"
                                className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-center hover:border-[var(--brand-accent)] focus-within:ring-2 focus-within:ring-[var(--brand-accent)] focus-within:ring-offset-2"
                            >
                                <Upload className="h-5 w-5 text-[var(--ink-secondary)]" aria-hidden="true" />
                                <span className="mt-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                                    {extractFile ? extractFile.name : pick("Choose image file", "Pilih file gambar")}
                                </span>
                                <input
                                    id="ai-photo-input"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => setExtractFile(e.target.files?.[0] || null)}
                                    className="sr-only"
                                />
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading || !extractFile}
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                        >
                            {isLoading ? (
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Sparkles className="h-4 w-4" aria-hidden="true" />
                            )}
                            {isLoading ? pick("Analyzing photo...", "Menganalisis foto...") : pick("Extract with Gemini Vision", "Ekstrak dengan Gemini Vision")}
                        </button>
                    </form>

                    <div className="proof-frame rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                        <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Extracted Fields", "Hasil Ekstraksi")}
                        </h3>
                        {extractResult?.data ? (
                            <div className="mt-4 space-y-4">
                                <dl className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm">
                                    {Object.entries(extractResult.data).map(([k, v]) => (
                                        <div key={k} className="flex items-center justify-between gap-3 py-2">
                                            <dt className="font-mono text-xs text-[var(--ink-secondary)]">{k}</dt>
                                            <dd className="truncate font-medium text-[var(--ink-primary)]">
                                                {String(v) || "-"}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                                <button
                                    type="button"
                                    onClick={() =>
                                        handoffToStudio({
                                            qrType: extractResult.kind,
                                            qrMode: "static",
                                            formSection: extractResult.kind,
                                            formPatch: extractResult.data,
                                        })
                                    }
                                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--ink-primary)] px-4 text-sm font-semibold text-[var(--bg-surface)] hover:opacity-90"
                                >
                                    {pick("Open Pre-Filled in QR Studio", "Buka Langsung di QR Studio")}
                                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                </button>
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-[var(--ink-secondary)]">
                                {pick(
                                    "Extracted contact, WiFi, or event fields will appear here for review before opening in QR Studio.",
                                    "Hasil ekstraksi kontak, WiFi, atau acara akan muncul di sini untuk ditinjau sebelum dibuka di QR Studio.",
                                )}
                            </p>
                        )}
                    </div>
                </div>
            ) : null}

            {/* Tab 2: Brand-DNA Auto-Styler */}
            {activeTab === "brand" ? (
                <div
                    id="ai-panel-brand"
                    role="tabpanel"
                    aria-labelledby="ai-tab-brand"
                    className="grid grid-cols-1 gap-6 lg:grid-cols-2"
                >
                    <form
                        onSubmit={handleBrandStyle}
                        className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
                    >
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Brand-DNA Print Styler", "Penata Gaya Brand-DNA")}
                        </h2>
                        <p className="text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Describe your brand and Gemini recommends a print-safe QR color palette (contrast checked >= 4.5:1), module shape, and scan CTA captions.",
                                "Deskripsikan brand Anda dan Gemini menyusun palet warna QR siap cetak (kontras diverifikasi >= 4.5:1), bentuk modul, serta teks CTA pindai.",
                            )}
                        </p>

                        <div className="space-y-1.5">
                            <label htmlFor="ai-brand-name" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Brand or Business Name", "Nama Brand atau Usaha")} *
                            </label>
                            <input
                                id="ai-brand-name"
                                type="text"
                                required
                                className="qr-input"
                                placeholder="Kopi Senja Roastery"
                                value={brandName}
                                onChange={(e) => setBrandName(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="ai-brand-industry" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Industry", "Bidang Usaha")} *
                            </label>
                            <input
                                id="ai-brand-industry"
                                type="text"
                                required
                                className="qr-input"
                                placeholder={pick("Specialty Coffee Shop / SaaS / Clinic", "Kedai Kopi / F&B / Klinik / SaaS")}
                                value={industry}
                                onChange={(e) => setIndustry(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="ai-brand-mood" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Visual Mood", "Nuansa Visual")}
                            </label>
                            <input
                                id="ai-brand-mood"
                                type="text"
                                className="qr-input"
                                value={activeMood}
                                onChange={(e) => {
                                    setMoodTouched(true);
                                    setCustomMood(e.target.value);
                                }}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                        >
                            {isLoading ? (
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Sparkles className="h-4 w-4" aria-hidden="true" />
                            )}
                            {isLoading ? pick("Designing palette...", "Menyusun palet...") : pick("Generate Brand QR Style", "Buat Gaya QR Brand")}
                        </button>
                    </form>

                    <div className="proof-frame rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                        <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Verified Style Recommendation", "Rekomendasi Gaya Terverifikasi")}
                        </h3>

                        {brandResult?.style ? (
                            <div className="mt-4 space-y-4">
                                <div className="grid grid-cols-3 gap-3">
                                    {[
                                        { key: "modules", label: pick("Modules", "Modul"), hex: brandResult.style.dotsColor },
                                        { key: "corners", label: pick("Corners", "Sudut"), hex: brandResult.style.cornerColor },
                                        { key: "paper", label: pick("Paper", "Latar"), hex: brandResult.style.bgColor },
                                    ].map((swatch) => (
                                        <div
                                            key={swatch.key}
                                            className="rounded-lg border border-[var(--border-hairline)] p-2.5 text-center"
                                        >
                                            <div
                                                className="h-10 w-full rounded-md border border-black/10"
                                                style={{ backgroundColor: swatch.hex }}
                                            />
                                            <p className="mt-1.5 text-xs font-semibold text-[var(--ink-primary)]">{swatch.label}</p>
                                            <p className="font-mono text-[11px] text-[var(--ink-secondary)]">{swatch.hex}</p>
                                        </div>
                                    ))}
                                </div>

                                <p className="text-xs font-medium text-[var(--status-good)]">
                                    {pick(
                                        `Server-verified contrast: ${brandResult.contrastRatio}:1 (print-safe)`,
                                        `Kontras terverifikasi server: ${brandResult.contrastRatio}:1 (aman cetak)`,
                                    )}
                                </p>
                                <p className="text-sm text-[var(--ink-secondary)]">{brandResult.style.rationale}</p>

                                <div>
                                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                                        {pick("Suggested Print CTA Captions", "Saran Teks CTA Cetak")}
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {brandResult.style.captions.map((cap, idx) => (
                                            <button
                                                key={`${idx}-${cap}`}
                                                type="button"
                                                onClick={() =>
                                                    handoffToStudio({
                                                        designPatch: {
                                                            dotsColor: brandResult.style.dotsColor,
                                                            cornerColor: brandResult.style.cornerColor,
                                                            bgColor: brandResult.style.bgColor,
                                                            dotType: brandResult.style.dotsType,
                                                            cornerType: brandResult.style.cornerSquareType,
                                                            cornerDotType: brandResult.style.cornerDotType,
                                                            frameStyle: "bottom-pill",
                                                            frameColor: brandResult.style.cornerColor,
                                                            frameLabel: cap,
                                                            transparentBg: false,
                                                        },
                                                    })
                                                }
                                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--brand-solid)] hover:text-[var(--brand-accent)]"
                                            >
                                                <span>{cap}</span>
                                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-[var(--ink-secondary)]">
                                {pick(
                                    "Generated colors, module styles, and ready-to-apply scan captions will appear here.",
                                    "Warna, bentuk modul, dan saran teks CTA siap pakai akan tampil di sini.",
                                )}
                            </p>
                        )}
                    </div>
                </div>
            ) : null}

            {/* Tab 3: Campaign & UTM Planner */}
            {activeTab === "campaign" ? (
                <div
                    id="ai-panel-campaign"
                    role="tabpanel"
                    aria-labelledby="ai-tab-campaign"
                    className="grid grid-cols-1 gap-6 lg:grid-cols-2"
                >
                    <form
                        onSubmit={handleCampaign}
                        className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
                    >
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Multi-Channel Campaign & UTM Planner", "Perencana Kampanye & UTM Multi-Kanal")}
                        </h2>
                        <p className="text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Draft clean aliases, UTM tags, and print CTAs across channels. Drafts are never saved to the database until you explicitly confirm each link.",
                                "Susun alias rapi, parameter UTM, dan teks CTA lintas kanal. Draf tidak pernah ditulis ke database sebelum Anda konfirmasi secara manual.",
                            )}
                        </p>

                        <div className="space-y-1.5">
                            <label htmlFor="ai-camp-url" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Target Landing Page URL", "URL Halaman Tujuan")} *
                            </label>
                            <input
                                id="ai-camp-url"
                                type="url"
                                required
                                className="qr-input"
                                placeholder="https://yourstore.com/ramadan-promo"
                                value={baseUrl}
                                onChange={(e) => setBaseUrl(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="ai-camp-brief" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Campaign Goal & Channels", "Tujuan Kampanye & Kanal Distribusi")} *
                            </label>
                            <textarea
                                id="ai-camp-brief"
                                rows={4}
                                required
                                className="qr-input resize-y"
                                placeholder={pick(
                                    "Opening a new cafe branch in Bandung. Need QR codes for table tents, packaging stickers, Instagram bio, and street flyers.",
                                    "Pembukaan cabang baru kafe di Bandung. Butuh QR untuk table tent meja, stiker kemasan, bio Instagram, dan brosur.",
                                )}
                                value={brief}
                                onChange={(e) => setBrief(e.target.value)}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                        >
                            {isLoading ? (
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Sparkles className="h-4 w-4" aria-hidden="true" />
                            )}
                            {isLoading ? pick("Drafting campaign...", "Menyusun draf kampanye...") : pick("Draft Campaign Links", "Susun Draf Link Kampanye")}
                        </button>
                    </form>

                    <div className="proof-frame rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                        <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Draft Suggestions (Review Required)", "Draf Saran (Perlu Konfirmasi)")}
                        </h3>

                        {campaignResult?.items?.length ? (
                            <div className="mt-4 space-y-3">
                                {campaignResult.items.map((item, idx) => (
                                    <div
                                        key={`${idx}-${item.alias}-${item.channel}`}
                                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-sm font-bold text-[var(--ink-primary)]">{item.channel}</span>
                                            <span className="rounded bg-[var(--brand-tint)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--brand-accent)]">
                                                /{item.alias}
                                            </span>
                                        </div>
                                        <p className="mt-1 truncate font-mono text-[11px] text-[var(--ink-secondary)]">
                                            {item.destinationUrl}
                                        </p>
                                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-[var(--ink-secondary)]">
                                                CTA: <strong className="text-[var(--ink-primary)]">{item.caption}</strong>
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => handoffToShortener(item)}
                                                className="inline-flex min-h-11 items-center gap-1 rounded-md bg-[var(--brand-solid)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                            >
                                                {pick("Create in Shortener", "Buat di Shortener")}
                                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-[var(--ink-secondary)]">
                                {pick(
                                    "Your channel-by-channel aliases, UTM-tagged URLs, and scan CTAs will appear here as safe drafts.",
                                    "Alias per kanal, URL bertag UTM, dan CTA cetak akan tampil di sini sebagai draf aman.",
                                )}
                            </p>
                        )}
                    </div>
                </div>
            ) : null}
        </div>
    );
}
