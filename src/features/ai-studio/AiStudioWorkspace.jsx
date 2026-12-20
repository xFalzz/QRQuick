"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowRight,
    Camera,
    CheckCircle2,
    Lock,
    LogIn,
    Palette,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Target,
    Upload,
    UserPlus,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

const MAX_AI_IMAGE_DIM = 1280;
const ALLOWED_AI_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

async function compressPhotoForAi(file) {
    // Downscale camera photos to crisp OCR dimensions so uploads stay fast (<500 KB) and never hit Vercel 4.5 MB limit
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

        const outputMime = file.type === "image/png" && file.size < 600_000 ? "image/png" : "image/jpeg";
        const dataUrl = outputMime === "image/jpeg" ? canvas.toDataURL("image/jpeg", 0.84) : canvas.toDataURL("image/png");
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

export default function AiStudioWorkspace({ initialUser = null }) {
    const router = useRouter();
    const { lang, pick } = useLang();
    const { data: liveSession } = authClient.useSession();

    const activeUser = liveSession?.user || initialUser;
    const isAuthenticated = Boolean(activeUser?.id || activeUser?.email);

    const [status, setStatus] = useState({
        loaded: false,
        configured: false,
        limits: { perMinute: 8, perDay: 40 },
    });
    const [remainingToday, setRemainingToday] = useState(null);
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
    const [needsRelogin, setNeedsRelogin] = useState(false);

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
                    limits: data?.limits || { perMinute: 8, perDay: 40 },
                });
                if (typeof data?.remainingToday === "number") {
                    setRemainingToday(data.remainingToday);
                }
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
        setNeedsRelogin(false);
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
                signal: AbortSignal.timeout(50_000),
            });
            const data = await safeReadJson(res);
            if (res.status === 401) {
                setNeedsRelogin(true);
                setError(
                    pick(
                        "Please sign in to your QRQuick account to use QRQuick AI Vision.",
                        "Silakan masuk ke akun QRQuick Anda untuk menggunakan QRQuick AI Vision.",
                    ),
                );
                return;
            }
            if (!res.ok || !data?.data) {
                setError(
                    data?.message ||
                        pick(
                            "QRQuick AI could not extract data from this photo. Please try a clearer image.",
                            "QRQuick AI gagal mengekstrak data dari foto ini. Silakan coba gambar yang lebih jelas.",
                        ),
                );
                return;
            }
            setExtractResult(data);
            if (typeof data.remainingToday === "number") setRemainingToday(data.remainingToday);
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setError(
                    pick(
                        "QRQuick AI extraction timed out. Please try again with a clearer photo.",
                        "Ekstraksi QRQuick AI habis waktu. Silakan coba lagi dengan foto yang lebih jelas.",
                    ),
                );
            } else {
                setError(pick("Could not reach the QRQuick AI service. Please try again.", "Tidak dapat menghubungi layanan QRQuick AI. Silakan coba lagi."));
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleBrandStyle = async (event) => {
        event.preventDefault();
        setError(null);
        setNeedsRelogin(false);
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
                signal: AbortSignal.timeout(50_000),
            });
            const data = await safeReadJson(res);
            if (res.status === 401) {
                setNeedsRelogin(true);
                setError(
                    pick(
                        "Please sign in to your QRQuick account to use QRQuick AI Brand-DNA.",
                        "Silakan masuk ke akun QRQuick Anda untuk menggunakan QRQuick AI Brand-DNA.",
                    ),
                );
                return;
            }
            if (!res.ok || !data?.style) {
                setError(
                    data?.message ||
                        pick("QRQuick AI style generation failed. Please try again.", "Pembuatan gaya QRQuick AI gagal. Silakan coba lagi."),
                );
                return;
            }
            setBrandResult(data);
            if (typeof data.remainingToday === "number") setRemainingToday(data.remainingToday);
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setError(pick("QRQuick AI request timed out. Please try again.", "Permintaan QRQuick AI habis waktu. Silakan coba lagi."));
            } else {
                setError(pick("Could not reach the QRQuick AI Brand-DNA service.", "Tidak dapat menghubungi layanan QRQuick AI Brand-DNA."));
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleCampaign = async (event) => {
        event.preventDefault();
        setError(null);
        setNeedsRelogin(false);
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
                signal: AbortSignal.timeout(50_000),
            });
            const data = await safeReadJson(res);
            if (res.status === 401) {
                setNeedsRelogin(true);
                setError(
                    pick(
                        "Please sign in to your QRQuick account to use QRQuick AI Campaign Planner.",
                        "Silakan masuk ke akun QRQuick Anda untuk menggunakan QRQuick AI Campaign Planner.",
                    ),
                );
                return;
            }
            if (!res.ok || !data?.items) {
                setError(
                    data?.message ||
                        pick("QRQuick AI campaign draft failed. Please try again.", "Penyusunan draf kampanye QRQuick AI gagal. Silakan coba lagi."),
                );
                return;
            }
            setCampaignResult(data);
            if (typeof data.remainingToday === "number") setRemainingToday(data.remainingToday);
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setError(pick("QRQuick AI request timed out. Please try again.", "Permintaan QRQuick AI habis waktu. Silakan coba lagi."));
            } else {
                setError(pick("Could not reach the QRQuick AI Campaign Planner.", "Tidak dapat menghubungi layanan QRQuick AI Campaign Planner."));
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
        { id: "extract", label: pick("QRQuick AI Vision", "QRQuick AI Vision"), icon: Camera },
        { id: "brand", label: pick("Brand-DNA Styler", "Gaya Brand-DNA"), icon: Palette },
        { id: "campaign", label: pick("Campaign & UTM Planner", "Perencana Kampanye & UTM"), icon: Target },
    ];

    // Public SSR-friendly preview + Member Access Gate when signed out
    if (!isAuthenticated) {
        const capabilities = [
            {
                icon: Camera,
                title: pick("QRQuick AI Vision (Photo-to-QR)", "QRQuick AI Vision (Foto ke QR)"),
                desc: pick(
                    "Upload a business card, WiFi router sticker, or event poster. QRQuick AI reads every field cleanly and opens it pre-filled inside QR Studio.",
                    "Unggah foto kartu nama, stiker router WiFi, atau poster acara. QRQuick AI membaca setiap kolom dengan rapi lalu membukanya siap cetak di QR Studio.",
                ),
            },
            {
                icon: Palette,
                title: pick("QRQuick AI Brand-DNA Styler", "QRQuick AI Gaya Brand-DNA"),
                desc: pick(
                    "Describe your brand and receive WCAG contrast-verified (>= 4.5:1) QR color palettes, module shapes, and scan CTA captions guaranteed to scan cleanly.",
                    "Deskripsikan brand Anda dan dapatkan palet warna QR terverifikasi kontras WCAG (>= 4.5:1), bentuk modul, dan teks CTA pindai yang dijamin terbaca.",
                ),
            },
            {
                icon: Target,
                title: pick("QRQuick AI Campaign & UTM Planner", "QRQuick AI Perencana Kampanye & UTM"),
                desc: pick(
                    "Turn a short campaign brief into channel-by-channel aliases, clean UTM parameters, and print CTAs in safe draft mode ready for Smart Shortener.",
                    "Ubah ringkasan kampanye menjadi alias per kanal, parameter UTM rapi, dan CTA cetak dalam mode draf aman yang siap dibuat di Smart Shortener.",
                ),
            },
        ];

        return (
            <div className="space-y-8">
                {/* Signature QRQuick AI Member Access Gate */}
                <div className="proof-frame rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-8">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-tint)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--brand-accent)]">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            {pick("Free QRQuick Account Required", "Khusus Akun QRQuick (Gratis)")}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--status-good-bg)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--status-good)]">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            {pick("40 Free AI Requests / Day · Zero API Key Setup", "40 Permintaan AI Gratis / Hari · Tanpa Atur API Key")}
                        </span>
                    </div>

                    <h2 className="mt-4 font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                        {pick("Sign in to unlock QRQuick AI Studio", "Masuk untuk membuka QRQuick AI Studio")}
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
                        {pick(
                            "To keep QRQuick AI fast, abuse-free, and completely free without asking for your own API keys, AI Studio is reserved for signed-in QRQuick members. Creating an account takes 15 seconds and also syncs your dynamic QR codes across devices.",
                            "Agar QRQuick AI tetap cepat, bebas penyalahgunaan, dan 100% gratis tanpa meminta API key pribadi Anda, AI Studio hanya tersedia bagi pengguna yang sudah masuk akun QRQuick. Pendaftaran gratis hanya butuh 15 detik sekaligus menyinkronkan QR dinamis Anda lintas perangkat.",
                        )}
                    </p>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                        <Link
                            href="/login?next=/ai"
                            className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)]"
                        >
                            <LogIn className="h-4 w-4" aria-hidden="true" />
                            {pick("Sign In to Use QRQuick AI", "Masuk untuk Pakai QRQuick AI")}
                        </Link>
                        <Link
                            href="/register?next=/ai"
                            className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                        >
                            <UserPlus className="h-4 w-4" aria-hidden="true" />
                            {pick("Create Free Account", "Daftar Akun Gratis")}
                        </Link>
                    </div>
                </div>

                {/* Crawlable Feature Overview (Great for Visitors, SEO & GEO) */}
                <section aria-label={pick("Included in QRQuick AI Studio", "Fitur dalam QRQuick AI Studio")}>
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("What you unlock with a free QRQuick account", "Yang langsung Anda dapatkan dengan akun gratis QRQuick")}
                    </h2>
                    <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
                        {capabilities.map((cap) => {
                            const Icon = cap.icon;
                            return (
                                <article
                                    key={cap.title}
                                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                                >
                                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--brand-tint)] text-[var(--brand-accent)]">
                                        <Icon className="h-5 w-5" aria-hidden="true" />
                                    </span>
                                    <h3 className="mt-3 font-[family-name:var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
                                        {cap.title}
                                    </h3>
                                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">{cap.desc}</p>
                                </article>
                            );
                        })}
                    </div>
                </section>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Security & Account Quota Banner */}
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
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
                                    ? pick("Checking QRQuick AI status...", "Memeriksa status QRQuick AI...")
                                    : status.configured
                                      ? pick("QRQuick AI Active", "QRQuick AI Aktif")
                                      : pick("QRQuick AI Standby", "QRQuick AI Siaga")}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--brand-tint)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                {pick("Member Session · Server-Isolated", "Sesi Akun · Terisolasi di Server")}
                            </span>
                            {typeof remainingToday === "number" ? (
                                <span className="inline-flex rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                                    {pick(`${remainingToday} left today`, `Sisa ${remainingToday} hari ini`)}
                                </span>
                            ) : null}
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {status.configured
                                ? pick(
                                      `Signed in as ${activeUser.email}. Protected by per-account limits (${status.limits.perMinute}/min, ${status.limits.perDay}/day), binary image verification, prompt-injection fencing, and draft-only suggestions.`,
                                      `Masuk sebagai ${activeUser.email}. Dilindungi batas per akun (${status.limits.perMinute}/menit, ${status.limits.perDay}/hari), validasi biner gambar, proteksi prompt-injection, dan mode draf aman.`,
                                  )
                                : pick(
                                      "QRQuick AI is currently in standby mode while server inference credentials are being refreshed.",
                                      "QRQuick AI sedang dalam mode siaga sementara kredensial inferensi server diperbarui.",
                                  )}
                        </p>
                    </div>
                </div>
            </div>

            {/* Mode Tabs (WAI-ARIA Roving Tabindex: balanced grid on phone/tablet, inline on desktop) */}
            <div
                role="tablist"
                aria-label={pick("QRQuick AI Studio tools", "Alat QRQuick AI Studio")}
                className="grid w-full grid-cols-1 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 sm:grid-cols-3 lg:inline-flex lg:w-auto"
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
                            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors lg:px-4 ${
                                selected
                                    ? "bg-[var(--brand-solid)] text-white"
                                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            }`}
                        >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {error ? (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
                >
                    <span>{error}</span>
                    {needsRelogin ? (
                        <Link
                            href="/login?next=/ai"
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                        >
                            {pick("Sign In", "Masuk")}
                        </Link>
                    ) : null}
                </div>
            ) : null}

            {/* Tab 1: Photo-to-QR */}
            {activeTab === "extract" ? (
                <div
                    id="ai-panel-extract"
                    role="tabpanel"
                    aria-labelledby="ai-tab-extract"
                    className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2"
                >
                    <form
                        onSubmit={handleExtract}
                        className="min-w-0 space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6"
                    >
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Extract QR Data from a Photo", "Ekstrak Data QR dari Foto")}
                        </h2>
                        <p className="text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Upload a photo of a business card, WiFi router sticker, or event flyer. QRQuick AI Vision reads the fields so you can launch QR Studio in one click.",
                                "Unggah foto kartu nama, stiker WiFi router, atau poster acara. QRQuick AI Vision mengekstrak datanya agar siap dibuka di QR Studio dalam satu klik.",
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
                            {isLoading
                                ? pick("Analyzing with QRQuick AI...", "Menganalisis dengan QRQuick AI...")
                                : pick("Extract with QRQuick AI Vision", "Ekstrak dengan QRQuick AI Vision")}
                        </button>
                    </form>

                    <div className="proof-frame self-start h-fit min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6 lg:sticky lg:top-20">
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
                    className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2"
                >
                    <form
                        onSubmit={handleBrandStyle}
                        className="min-w-0 space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6"
                    >
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Brand-DNA Print Styler", "Penata Gaya Brand-DNA")}
                        </h2>
                        <p className="text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Describe your brand and QRQuick AI recommends a print-safe QR color palette (contrast checked >= 4.5:1), module shape, and scan CTA captions.",
                                "Deskripsikan brand Anda dan QRQuick AI menyusun palet warna QR siap cetak (kontras diverifikasi >= 4.5:1), bentuk modul, serta teks CTA pindai.",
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
                            {isLoading
                                ? pick("Designing with QRQuick AI...", "Menyusun palet dengan QRQuick AI...")
                                : pick("Generate Brand QR Style", "Buat Gaya QR Brand")}
                        </button>
                    </form>

                    <div className="proof-frame self-start h-fit min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6 lg:sticky lg:top-20">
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
                    className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2"
                >
                    <form
                        onSubmit={handleCampaign}
                        className="min-w-0 space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6"
                    >
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Multi-Channel Campaign & UTM Planner", "Perencana Kampanye & UTM Multi-Kanal")}
                        </h2>
                        <p className="text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Draft clean aliases, UTM tags, and print CTAs across channels with QRQuick AI. Drafts are never saved to the database until you explicitly confirm each link.",
                                "Susun alias rapi, parameter UTM, dan teks CTA lintas kanal bersama QRQuick AI. Draf tidak pernah ditulis ke database sebelum Anda konfirmasi secara manual.",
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
                            {isLoading
                                ? pick("Drafting with QRQuick AI...", "Menyusun draf dengan QRQuick AI...")
                                : pick("Draft Campaign Links", "Susun Draf Link Kampanye")}
                        </button>
                    </form>

                    <div className="proof-frame self-start h-fit min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6 lg:sticky lg:top-20">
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
