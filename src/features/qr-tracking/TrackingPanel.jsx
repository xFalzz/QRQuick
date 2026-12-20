"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
    BarChart3,
    Camera,
    CameraOff,
    Check,
    Copy,
    Download,
    ExternalLink,
    KeyRound,
    Lock,
    Pause,
    Play,
    RefreshCw,
    Save,
    Search,
    ShieldAlert,
    Smartphone,
    Trash2,
    Unlock,
    Upload,
    X,
} from "lucide-react";
import { extractShortCodeFromInput, normalizeUrlInput } from "@/lib/url-validation";
import {
    findEditTokenByShortCode,
    removeHistoryEntry,
    updateHistoryEntry,
} from "@/features/qr-studio/history-store";
import { escapeCsvCell, safeReadJson, triggerBlobDownload } from "@/lib/utils";
import { useLang } from "@/components/LanguageProvider";

const ALLOWED_SCAN_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_DECODE_DIMENSION = 2048;

function toDatetimeLocalValue(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function TrackingPanel({ initialCode = "", onNotify, onHistoryChanged }) {
    const { lang, pick } = useLang();
    const [lookupInput, setLookupInput] = useState(initialCode);
    const [dragActive, setDragActive] = useState(false);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [decodedExternal, setDecodedExternal] = useState(null);
    const [isLoading, setIsLoading] = useState(Boolean(initialCode));
    const [error, setError] = useState(null);
    const [result, setResult] = useState(null);

    // Camera scanner state
    const [cameraActive, setCameraActive] = useState(false);
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const rafRef = useRef(null);
    const cameraSessionRef = useRef(0);
    const copyTimerRef = useRef(null);

    // Dynamic Link Management state
    const [editToken, setEditToken] = useState("");
    const [editDestUrl, setEditDestUrl] = useState("");
    const [editLabel, setEditLabel] = useState("");
    const [editIosUrl, setEditIosUrl] = useState("");
    const [editAndroidUrl, setEditAndroidUrl] = useState("");
    const [editMaxClicks, setEditMaxClicks] = useState("");
    const [editExpiresAt, setEditExpiresAt] = useState("");
    const [editPassword, setEditPassword] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [copiedExternal, setCopiedExternal] = useState(false);

    const syncManageFields = useCallback((link) => {
        if (!link) return;
        setEditDestUrl(link.longLink || "");
        setEditLabel(link.label || "");
        setEditIosUrl(link.iosUrl || "");
        setEditAndroidUrl(link.androidUrl || "");
        setEditMaxClicks(link.maxClicks ? String(link.maxClicks) : "");
        setEditExpiresAt(link.expiresAt ? toDatetimeLocalValue(link.expiresAt) : "");
        setEditPassword("");
    }, []);

    const stopCamera = useCallback(() => {
        cameraSessionRef.current += 1;
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setCameraActive(false);
    }, []);

    // Separate unmount cleanup from previewUrl revocation so changing previewUrl never kills an active camera
    useEffect(() => {
        return () => {
            stopCamera();
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, [stopCamera]);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const fetchLinkStats = useCallback(
        async (shortCode, explicitToken) => {
            setIsLoading(true);
            setError(null);
            setDecodedExternal(null);

            const tokenToUse =
                explicitToken !== undefined
                    ? explicitToken.trim()
                    : (findEditTokenByShortCode(shortCode) || "").trim();

            try {
                const headers = {};
                if (tokenToUse) {
                    headers["X-Edit-Token"] = tokenToUse;
                }
                const response = await fetch(`/api/links/${encodeURIComponent(shortCode)}`, {
                    headers,
                    signal: AbortSignal.timeout(10_000),
                });
                const data = await safeReadJson(response);

                if (!response.ok || !data?.link) {
                    setResult(null);
                    setError(
                        data?.message ||
                            pick(
                                "No tracking data found for this short code.",
                                "Data pelacakan tidak ditemukan untuk kode pendek ini.",
                            ),
                    );
                    return;
                }

                setResult(data);
                syncManageFields(data.link);
                setConfirmDelete(false);
                if (explicitToken === undefined) {
                    const localToken = findEditTokenByShortCode(data.link.shortLink);
                    setEditToken(localToken || "");
                } else if (explicitToken.trim() && !data.link.canManage && !data.link.isOwner) {
                    onNotify?.(
                        "error",
                        pick(
                            "That edit token did not unlock this link. Double-check the token or sign in as the owner.",
                            "Token edit tersebut tidak cocok untuk membuka kunci link ini. Periksa kembali token atau masuk sebagai pemilik.",
                        ),
                    );
                } else if (explicitToken.trim() && data.link.canManage) {
                    onNotify?.(
                        "success",
                        pick("Link unlocked with your edit token.", "Link berhasil dibuka dengan token edit Anda."),
                    );
                }
            } catch (err) {
                setResult(null);
                if (err instanceof DOMException && err.name === "TimeoutError") {
                    setError(
                        pick(
                            "Request timed out while loading analytics. Please try again.",
                            "Permintaan habis waktu saat memuat analitik. Silakan coba lagi.",
                        ),
                    );
                } else {
                    setError(
                        pick(
                            "Could not reach the tracking service. Please try again.",
                            "Tidak dapat terhubung ke layanan pelacakan. Silakan coba lagi.",
                        ),
                    );
                }
            } finally {
                setIsLoading(false);
            }
        },
        [onNotify, pick, syncManageFields],
    );

    useEffect(() => {
        if (!initialCode) return;
        let active = true;
        const localToken = (findEditTokenByShortCode(initialCode) || "").trim();
        const headers = localToken ? { "X-Edit-Token": localToken } : {};

        fetch(`/api/links/${encodeURIComponent(initialCode)}`, {
            headers,
            signal: AbortSignal.timeout(10_000),
        })
            .then(async (response) => {
                const data = await safeReadJson(response);
                if (!active) return;
                if (!response.ok || !data?.link) {
                    setResult(null);
                    setError(
                        data?.message ||
                            pick(
                                "No tracking data found for this short code.",
                                "Data pelacakan tidak ditemukan untuk kode pendek ini.",
                            ),
                    );
                    return;
                }
                setResult(data);
                syncManageFields(data.link);
                setEditToken(localToken);
            })
            .catch(() => {
                if (!active) return;
                setResult(null);
                setError(
                    pick(
                        "Could not reach the tracking service. Please try again.",
                        "Tidak dapat terhubung ke layanan pelacakan. Silakan coba lagi.",
                    ),
                );
            })
            .finally(() => {
                if (active) setIsLoading(false);
            });

        return () => {
            active = false;
        };
    }, [initialCode, pick, syncManageFields]);

    const resolveDecodedText = useCallback(
        (rawText) => {
            const origin = typeof window !== "undefined" ? window.location.origin : "";
            const parsed = extractShortCodeFromInput(rawText, origin);

            if (parsed.ok) {
                setLookupInput(parsed.shortCode);
                fetchLinkStats(parsed.shortCode);
            } else if (parsed.reason === "external_domain") {
                setResult(null);
                setError(null);
                setDecodedExternal(parsed.decodedData);
                setIsLoading(false);
            } else {
                setResult(null);
                setError(null);
                setDecodedExternal(rawText);
                setIsLoading(false);
            }
        },
        [fetchLinkStats],
    );

    const handleManualSubmit = (event) => {
        event.preventDefault();
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const parsed = extractShortCodeFromInput(lookupInput, origin);
        if (!parsed.ok) {
            setResult(null);
            setDecodedExternal(null);
            setError(
                parsed.reason === "external_domain"
                    ? pick(
                          "That URL belongs to another website. Tracking works only for QRQuick dynamic short links.",
                          "URL tersebut milik situs lain. Pelacakan hanya tersedia untuk short link dinamis QRQuick.",
                      )
                    : pick(
                          "Enter a valid QRQuick short code (for example, Ab3k9Zx2) or full QRQuick short URL.",
                          "Masukkan kode pendek QRQuick yang valid (misalnya Ab3k9Zx2) atau short URL QRQuick lengkap.",
                      ),
            );
            return;
        }
        fetchLinkStats(parsed.shortCode);
    };

    const handleQrImageFile = async (file) => {
        if (!file) return;
        if (!ALLOWED_SCAN_MIMES.has(file.type)) {
            setError(
                pick(
                    "Upload a PNG, JPG, or WEBP image containing a QR code.",
                    "Unggah gambar PNG, JPG, atau WEBP yang berisi QR code.",
                ),
            );
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError(pick("Image file must be 5 MB or smaller.", "Ukuran file gambar maksimal 5 MB."));
            return;
        }

        const objectUrl = URL.createObjectURL(file);
        setPreviewUrl(objectUrl);
        setError(null);
        setDecodedExternal(null);
        setResult(null);
        setIsLoading(true);

        try {
            const [{ default: jsQR }, bitmap] = await Promise.all([
                import("jsqr"),
                createImageBitmap(file),
            ]);

            const scale = Math.min(1, MAX_DECODE_DIMENSION / Math.max(bitmap.width, bitmap.height));
            const w = Math.max(1, Math.round(bitmap.width * scale));
            const h = Math.max(1, Math.round(bitmap.height * scale));

            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(bitmap, 0, 0, w, h);
            bitmap.close();

            const imageData = ctx.getImageData(0, 0, w, h);
            const code = jsQR(imageData.data, imageData.width, imageData.height);

            if (!code?.data) {
                setError(
                    pick(
                        "Could not detect a QR code in this image. Ensure the code is sharp and uncropped.",
                        "QR code tidak terdeteksi pada gambar ini. Pastikan gambar tajam dan tidak terpotong.",
                    ),
                );
                setIsLoading(false);
                return;
            }

            resolveDecodedText(code.data);
        } catch {
            setError(
                pick(
                    "Failed to read that image file. Try a standard PNG or JPG screenshot.",
                    "Gagal membaca file gambar tersebut. Coba tangkapan layar PNG atau JPG standar.",
                ),
            );
            setIsLoading(false);
        }
    };

    const startCameraScanner = async () => {
        setError(null);
        setDecodedExternal(null);
        if (!navigator.mediaDevices?.getUserMedia) {
            setError(
                pick(
                    "Camera scanning is not supported in this browser. Upload a QR image instead.",
                    "Pemindaian kamera tidak didukung di browser ini. Unggah gambar QR sebagai gantinya.",
                ),
            );
            return;
        }

        const sessionId = ++cameraSessionRef.current;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment" },
                audio: false,
            });
            if (cameraSessionRef.current !== sessionId) {
                stream.getTracks().forEach((track) => track.stop());
                return;
            }
            streamRef.current = stream;
            setCameraActive(true);

            const { default: jsQR } = await import("jsqr");
            if (cameraSessionRef.current !== sessionId || !streamRef.current) {
                return;
            }

            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d", { willReadFrequently: true });

            const scanFrame = () => {
                if (cameraSessionRef.current !== sessionId || !streamRef.current) return;
                const video = videoRef.current;

                if (video && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
                    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
                    canvas.width = Math.round(video.videoWidth * scale);
                    canvas.height = Math.round(video.videoHeight * scale);
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const code = jsQR(img.data, img.width, img.height);
                    if (code?.data) {
                        stopCamera();
                        onNotify?.("success", pick("QR code scanned from camera.", "QR code berhasil dipindai dari kamera."));
                        resolveDecodedText(code.data);
                        return;
                    }
                }
                rafRef.current = requestAnimationFrame(scanFrame);
            };

            requestAnimationFrame(() => {
                if (cameraSessionRef.current !== sessionId || !streamRef.current) return;
                if (videoRef.current) {
                    videoRef.current.srcObject = streamRef.current;
                    videoRef.current.play().catch(() => {});
                }
                rafRef.current = requestAnimationFrame(scanFrame);
            });
        } catch {
            stopCamera();
            setError(
                pick(
                    "Camera access was denied or unavailable. Grant permission or upload a QR image.",
                    "Akses kamera ditolak atau tidak tersedia. Beri izin kamera atau unggah gambar QR.",
                ),
            );
        }
    };

    const handleUpdateLink = async (patchPayload, successMsg) => {
        if (!result?.link?.shortLink) return;
        const canSendAuth = Boolean(result?.link?.isOwner || editToken.trim());
        if (!canSendAuth) {
            onNotify?.(
                "error",
                pick(
                    "Sign in as the owner or enter your private edit token to modify this dynamic QR.",
                    "Masuk sebagai pemilik atau masukkan token edit privat untuk mengubah QR dinamis ini.",
                ),
            );
            return;
        }
        setIsSaving(true);
        try {
            const headers = { "Content-Type": "application/json" };
            if (!result.link.isOwner && editToken.trim()) {
                headers["X-Edit-Token"] = editToken.trim();
            }
            const res = await fetch(`/api/links/${encodeURIComponent(result.link.shortLink)}`, {
                method: "PATCH",
                headers,
                body: JSON.stringify(patchPayload),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok || !data?.shortLink) {
                onNotify?.("error", data?.message || pick("Failed to update link.", "Gagal memperbarui link."));
                return;
            }
            setResult((prev) => (prev ? { ...prev, link: data } : prev));
            syncManageFields(data);
            updateHistoryEntry(data.shortLink, {
                longLink: data.longLink,
                label: data.label,
                isActive: data.isActive,
            });
            onHistoryChanged?.();
            onNotify?.("success", successMsg);
        } catch {
            onNotify?.("error", pick("Network error while updating link.", "Gangguan jaringan saat memperbarui link."));
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveAllSettings = () => {
        if (!result?.link) return;
        const patch = {};

        if (editDestUrl.trim()) {
            const normalized = normalizeUrlInput(editDestUrl, { allowImplicitHttps: true });
            if (!normalized) {
                onNotify?.("error", pick("Enter a valid destination URL.", "Masukkan URL tujuan yang valid."));
                return;
            }
            patch.longLink = normalized;
        } else if (!result.link.destinationRedacted) {
            onNotify?.("error", pick("Destination URL cannot be empty.", "URL tujuan tidak boleh kosong."));
            return;
        }

        patch.label = editLabel.trim() || null;

        if (editIosUrl.trim()) {
            const normalizedIos = normalizeUrlInput(editIosUrl, { allowImplicitHttps: true });
            if (!normalizedIos) {
                onNotify?.("error", pick("Enter a valid iOS override URL.", "Masukkan URL khusus iOS yang valid."));
                return;
            }
            patch.iosUrl = normalizedIos;
        } else {
            patch.iosUrl = null;
        }

        if (editAndroidUrl.trim()) {
            const normalizedAndroid = normalizeUrlInput(editAndroidUrl, { allowImplicitHttps: true });
            if (!normalizedAndroid) {
                onNotify?.("error", pick("Enter a valid Android override URL.", "Masukkan URL khusus Android yang valid."));
                return;
            }
            patch.androidUrl = normalizedAndroid;
        } else {
            patch.androidUrl = null;
        }

        if (editMaxClicks.trim()) {
            if (!/^\d+$/.test(editMaxClicks.trim())) {
                onNotify?.(
                    "error",
                    pick("Max clicks must be a whole number between 1 and 1,000,000.", "Batas klik harus bilangan bulat antara 1 dan 1.000.000."),
                );
                return;
            }
            const parsedMax = Number.parseInt(editMaxClicks.trim(), 10);
            if (parsedMax < 1 || parsedMax > 1_000_000) {
                onNotify?.(
                    "error",
                    pick("Max clicks must be between 1 and 1,000,000.", "Batas klik harus antara 1 dan 1.000.000."),
                );
                return;
            }
            patch.maxClicks = parsedMax;
        } else {
            patch.maxClicks = null;
        }

        if (editExpiresAt) {
            const parsedDate = new Date(editExpiresAt);
            if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
                onNotify?.(
                    "error",
                    pick("Expiration time must be in the future.", "Waktu kedaluwarsa harus di masa mendatang."),
                );
                return;
            }
            patch.expiresAt = parsedDate.toISOString();
        } else if (result.link.expiresAt) {
            patch.expiresAt = null;
        }

        if (editPassword) {
            if (editPassword.length < 4 || editPassword.length > 72) {
                onNotify?.(
                    "error",
                    pick("Link password must be between 4 and 72 characters.", "Kata sandi link harus antara 4 hingga 72 karakter."),
                );
                return;
            }
            patch.password = editPassword;
        }

        handleUpdateLink(patch, pick("Link settings updated.", "Pengaturan link berhasil diperbarui."));
    };

    const handleDeleteLink = async () => {
        if (!result?.link?.shortLink) return;
        if (!result?.link?.isOwner && !editToken.trim()) return;
        setIsSaving(true);
        try {
            const headers = {};
            if (!result.link.isOwner && editToken.trim()) {
                headers["X-Edit-Token"] = editToken.trim();
            }
            const res = await fetch(`/api/links/${encodeURIComponent(result.link.shortLink)}`, {
                method: "DELETE",
                headers,
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify?.("error", data?.message || pick("Could not delete link.", "Gagal menghapus link."));
                return;
            }
            removeHistoryEntry(result.link.shortLink);
            onHistoryChanged?.();
            setResult(null);
            setConfirmDelete(false);
            setLookupInput("");
            onNotify?.("success", pick("Dynamic QR link deleted permanently.", "Link QR dinamis dihapus secara permanen."));
        } catch {
            onNotify?.("error", pick("Network error while deleting link.", "Gangguan jaringan saat menghapus link."));
        } finally {
            setIsSaving(false);
        }
    };

    const handleExportCsv = () => {
        if (!result?.link || !result?.analytics) return;
        const lines = [
            [pick("Metric", "Metrik"), pick("Value", "Nilai")].map(escapeCsvCell).join(","),
            [pick("Short Code", "Kode Pendek"), result.link.shortLink].map(escapeCsvCell).join(","),
            [
                pick("Destination URL", "URL Tujuan"),
                result.link.destinationRedacted ? "[Protected]" : result.link.longLink || "",
            ]
                .map(escapeCsvCell)
                .join(","),
            [
                pick("Status", "Status"),
                result.link.isActive ? pick("Active", "Aktif") : pick("Paused", "Dijeda"),
            ]
                .map(escapeCsvCell)
                .join(","),
            [pick("Total Scans", "Total Scan"), result.analytics.totalScans].map(escapeCsvCell).join(","),
            [pick("Scans (30d)", "Scan (30 hari)"), result.analytics.scansLast30Days].map(escapeCsvCell).join(","),
            [pick("Unique Visitors (30d)", "Pengunjung Unik (30h)"), result.analytics.uniqueScans30Days]
                .map(escapeCsvCell)
                .join(","),
            "",
            [pick("Date (UTC)", "Tanggal (UTC)"), pick("Scans", "Scan")].map(escapeCsvCell).join(","),
            ...result.analytics.daily.map((d) => [d.date, d.scans].map(escapeCsvCell).join(",")),
        ];
        const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
        triggerBlobDownload(blob, `qrquick-analytics-${result.link.shortLink}.csv`);
        onNotify?.("success", pick("Exported analytics CSV.", "CSV analitik berhasil diekspor."));
    };

    const maxDaily = result?.analytics?.daily
        ? Math.max(1, ...result.analytics.daily.map((d) => d.scans))
        : 1;

    const isExpired = Boolean(result?.link?.expiresAt && new Date(result.link.expiresAt) <= new Date());
    const hasEditAuth = Boolean(result?.link?.isOwner || editToken.trim());

    return (
        <div className="space-y-6">
            {/* Lookup & Scanner Controls */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Manual Short Code Lookup */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("Look up by short code", "Cari dengan kode pendek")}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        {pick(
                            "Paste a QRQuick short code or full URL to inspect live scan analytics.",
                            "Tempel kode pendek QRQuick atau URL lengkap untuk melihat analitik scan langsung.",
                        )}
                    </p>
                    <form onSubmit={handleManualSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
                        <label htmlFor="tracking-code-input" className="sr-only">
                            {pick("Short code or QRQuick URL", "Kode pendek atau URL QRQuick")}
                        </label>
                        <input
                            id="tracking-code-input"
                            type="text"
                            className="qr-input font-mono text-sm"
                            placeholder={pick(
                                "e.g. summer-menu or https://qrquicks.vercel.app/...",
                                "mis. menu-promo atau https://qrquicks.vercel.app/...",
                            )}
                            value={lookupInput}
                            onChange={(e) => setLookupInput(e.target.value)}
                        />
                        <button
                            type="submit"
                            disabled={isLoading || !lookupInput.trim()}
                            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                        >
                            {isLoading ? (
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Search className="h-4 w-4" aria-hidden="true" />
                            )}
                            {pick("Inspect", "Periksa")}
                        </button>
                    </form>
                </div>

                {/* Upload QR Image or Live Camera Scanner */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                {pick("Scan QR image or camera", "Pindai gambar QR atau kamera")}
                            </h2>
                            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                                {pick(
                                    "Upload a QR image or scan a printed code directly.",
                                    "Unggah gambar QR atau pindai kode cetak secara langsung.",
                                )}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={cameraActive ? stopCamera : startCameraScanner}
                            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                            {cameraActive ? (
                                <>
                                    <CameraOff className="h-4 w-4" aria-hidden="true" />
                                    {pick("Stop camera", "Hentikan kamera")}
                                </>
                            ) : (
                                <>
                                    <Camera className="h-4 w-4" aria-hidden="true" />
                                    {pick("Use camera", "Gunakan kamera")}
                                </>
                            )}
                        </button>
                    </div>

                    {cameraActive ? (
                        <div className="mt-4 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-black">
                            <video
                                ref={videoRef}
                                playsInline
                                muted
                                className="aspect-video w-full object-cover"
                            />
                            <p className="bg-[var(--bg-surface)] px-3 py-2 text-center text-xs text-[var(--ink-secondary)]">
                                {pick(
                                    "Point your camera at a QR code to decode automatically.",
                                    "Arahkan kamera ke QR code untuk membaca otomatis.",
                                )}
                            </p>
                        </div>
                    ) : previewUrl ? (
                        <div className="mt-4 flex items-center gap-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={previewUrl}
                                alt={pick("Uploaded QR code", "Gambar QR yang diunggah")}
                                width={80}
                                height={80}
                                className="h-20 w-20 rounded-md bg-white object-contain p-1"
                            />
                            <div className="min-w-0 flex-1 text-sm">
                                <p className="font-medium text-[var(--ink-primary)]">
                                    {pick("QR image decoded", "Gambar QR berhasil dibaca")}
                                </p>
                                <p className="text-xs text-[var(--ink-secondary)]">
                                    {pick(
                                        "Upload another image or inspect results below.",
                                        "Unggah gambar lain atau periksa hasilnya di bawah.",
                                    )}
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label={pick("Clear uploaded QR image", "Hapus gambar QR yang diunggah")}
                                onClick={() => setPreviewUrl(null)}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--status-danger)]"
                            >
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    ) : (
                        <div
                            onDragEnter={(e) => {
                                e.preventDefault();
                                setDragActive(true);
                            }}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setDragActive(true);
                            }}
                            onDragLeave={(e) => {
                                e.preventDefault();
                                setDragActive(false);
                            }}
                            onDrop={(e) => {
                                e.preventDefault();
                                setDragActive(false);
                                const file = e.dataTransfer.files?.[0];
                                handleQrImageFile(file);
                            }}
                            className={`mt-4 flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-5 text-center transition-colors ${
                                dragActive
                                    ? "border-[var(--brand-accent)] bg-[var(--brand-tint)]"
                                    : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                            }`}
                        >
                            <Upload className="h-6 w-6 text-[var(--ink-secondary)]" aria-hidden="true" />
                            <p className="mt-2 text-sm text-[var(--ink-primary)]">
                                {pick("Drag a QR image here, or", "Seret gambar QR ke sini, atau")}
                            </p>
                            <label
                                htmlFor="tracking-qr-upload"
                                className="mt-2 inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-[var(--ink-primary)] px-4 text-xs font-semibold text-[var(--bg-surface)] focus-within:ring-2 focus-within:ring-[var(--brand-accent)] focus-within:ring-offset-2"
                            >
                                {pick("Choose PNG / JPG / WEBP", "Pilih PNG / JPG / WEBP")}
                                <input
                                    id="tracking-qr-upload"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => {
                                        handleQrImageFile(e.target.files?.[0]);
                                        e.target.value = "";
                                    }}
                                    className="sr-only"
                                />
                            </label>
                            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                                {pick(
                                    "Max 5 MB · Decoded privately in your browser",
                                    "Maks 5 MB · Dibaca secara privat di browser Anda",
                                )}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Loading Skeleton */}
            {isLoading && !result ? (
                <div
                    role="status"
                    aria-label={pick("Loading link analytics", "Memuat analitik link")}
                    className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
                >
                    <div className="h-7 w-48 animate-pulse rounded bg-[var(--bg-subtle)]" />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="h-24 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
                        <div className="h-24 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
                        <div className="h-24 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
                    </div>
                    <div className="h-36 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
                </div>
            ) : null}

            {/* Error State */}
            {error ? (
                <div
                    role="alert"
                    className="rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
                >
                    {error}
                </div>
            ) : null}

            {/* External / Static QR Decoded Helpfully */}
            {decodedExternal ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                    <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                        {pick("Decoded non-tracked QR payload", "Isi QR statis yang terbaca")}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        {pick(
                            "This QR code does not point to a QRQuick dynamic short link, so click stats are not recorded. Here is its decoded content:",
                            "QR code ini tidak mengarah ke short link dinamis QRQuick, sehingga statistik klik tidak direkam. Berikut isi yang terbaca:",
                        )}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--bg-subtle)] p-3">
                        <code className="min-w-0 flex-1 break-all font-mono text-xs text-[var(--ink-primary)]">
                            {decodedExternal}
                        </code>
                        <button
                            type="button"
                            onClick={async () => {
                                try {
                                    await navigator.clipboard.writeText(decodedExternal);
                                    setCopiedExternal(true);
                                    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                                    copyTimerRef.current = setTimeout(() => setCopiedExternal(false), 2000);
                                } catch {
                                    // ignore
                                }
                            }}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)]"
                        >
                            {copiedExternal ? (
                                <Check className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                            ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {copiedExternal ? pick("Copied", "Disalin") : pick("Copy", "Salin")}
                        </button>
                    </div>
                </div>
            ) : null}

            {/* Analytics Results */}
            {result ? (
                <div className="space-y-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                        <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-lg font-bold text-[var(--ink-primary)]">
                                    /{result.link.shortLink}
                                </span>
                                <span
                                    className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                                        result.link.isActive && !isExpired
                                            ? "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                            : "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                                    }`}
                                >
                                    {isExpired
                                        ? pick("Expired", "Kedaluwarsa")
                                        : result.link.isActive
                                          ? pick("Active", "Aktif")
                                          : pick("Paused", "Dijeda")}
                                </span>
                                {result.link.label ? (
                                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                                        {result.link.label}
                                    </span>
                                ) : null}
                                {result.link.hasPassword ? (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--brand-tint)] px-2 py-0.5 text-xs font-medium text-[var(--brand-accent)]">
                                        <Lock className="h-3 w-3" aria-hidden="true" />
                                        {pick("Password", "Kata Sandi")}
                                    </span>
                                ) : null}
                                {result.link.maxClicks ? (
                                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                                        {pick(`Max ${result.link.maxClicks}`, `Maks ${result.link.maxClicks}`)}
                                    </span>
                                ) : null}
                                {result.link.iosUrl || result.link.androidUrl ? (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--status-good-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-good)]">
                                        <Smartphone className="h-3 w-3" aria-hidden="true" />
                                        {pick("Smart Routing", "Routing Perangkat")}
                                    </span>
                                ) : null}
                            </div>

                            {result.link.destinationRedacted ? (
                                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                                    <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--status-warn)]" aria-hidden="true" />
                                    {pick(
                                        "Destination URL is protected. Sign in as the owner or unlock with the creator edit token below.",
                                        "URL tujuan dilindungi. Masuk sebagai pemilik atau buka kunci dengan token edit pembuat di bawah.",
                                    )}
                                </p>
                            ) : result.link.longLink ? (
                                <a
                                    href={result.link.longLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex max-w-full items-center gap-1.5 break-all text-sm text-[var(--brand-accent)] hover:underline"
                                >
                                    <span>{result.link.longLink}</span>
                                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                </a>
                            ) : null}

                            {result.link.expiresAt ? (
                                <p className="font-mono text-xs text-[var(--ink-secondary)]">
                                    {pick("Expires:", "Kedaluwarsa:")}{" "}
                                    {new Date(result.link.expiresAt).toLocaleString(lang === "id" ? "id-ID" : "en-US")}
                                </p>
                            ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={handleExportCsv}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                            >
                                <Download className="h-4 w-4" aria-hidden="true" />
                                {pick("Export CSV", "Ekspor CSV")}
                            </button>
                            <button
                                type="button"
                                onClick={() => fetchLinkStats(result.link.shortLink, editToken)}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                                {pick("Refresh", "Segarkan")}
                            </button>
                        </div>
                    </div>

                    {result.analytics?.analyticsRestricted ? (
                        <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-xs text-[var(--ink-secondary)]">
                            {pick(
                                "Detailed 30-day charts and device/country breakdowns are hidden for password-protected links until verified by the owner or creator edit token.",
                                "Grafik 30 hari dan rincian perangkat/negara disembunyikan untuk link ber-kata sandi hingga diverifikasi oleh pemilik atau token edit pembuat.",
                            )}
                        </div>
                    ) : null}

                    {/* KPI Cards */}
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 sm:p-4">
                            <p className="text-[11px] font-medium text-[var(--ink-secondary)] sm:text-xs">
                                {pick("Total scans", "Total scan")}
                            </p>
                            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--ink-primary)] sm:text-3xl">
                                {result.analytics.totalScans}
                            </p>
                        </div>
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 sm:p-4">
                            <p className="text-[11px] font-medium text-[var(--ink-secondary)] sm:text-xs">
                                {pick("Scans (30d)", "Scan (30h)")}
                            </p>
                            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--ink-primary)] sm:text-3xl">
                                {result.analytics.scansLast30Days}
                            </p>
                        </div>
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 sm:p-4">
                            <p className="text-[11px] font-medium text-[var(--ink-secondary)] sm:text-xs">
                                {pick("Unique (30d)", "Unik (30h)")}
                            </p>
                            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--ink-primary)] sm:text-3xl">
                                {result.analytics.uniqueScans30Days}
                            </p>
                        </div>
                    </div>

                    {/* 14-Day Scan Activity Chart */}
                    <div>
                        <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                            {pick("Scans over last 14 days (UTC)", "Aktivitas scan 14 hari terakhir (UTC)")}
                        </h3>
                        <div className="mt-3 overflow-x-auto pb-1">
                            <div className="grid h-40 min-w-[300px] grid-cols-14 items-end gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 sm:gap-1.5 sm:p-3">
                                {result.analytics.daily.map((day) => {
                                    const heightPct = Math.max(8, Math.round((day.scans / maxDaily) * 100));
                                    return (
                                        <div
                                            key={day.date}
                                            title={`${day.date}: ${day.scans} ${pick("scans", "scan")}`}
                                            className="flex h-full flex-col items-center gap-1"
                                        >
                                            <span className="h-3.5 font-mono text-[10px] leading-none tabular-nums text-[var(--ink-secondary)]">
                                                {day.scans > 0 ? day.scans : ""}
                                            </span>
                                            <div className="flex w-full flex-1 items-end">
                                                <div
                                                    className="w-full rounded-t bg-[var(--brand-solid)] transition-all"
                                                    style={{
                                                        height: day.scans > 0 ? `${heightPct}%` : "4px",
                                                        opacity: day.scans > 0 ? 1 : 0.25,
                                                    }}
                                                />
                                            </div>
                                            <span className="font-mono text-[10px] leading-none tabular-nums text-[var(--ink-secondary)]">
                                                {day.date.slice(8)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Breakdowns */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        {[
                            { key: "devices", title: pick("Devices", "Perangkat"), items: result.analytics.devices },
                            { key: "browsers", title: pick("Browsers", "Browser"), items: result.analytics.browsers },
                            { key: "countries", title: pick("Countries", "Negara"), items: result.analytics.countries },
                        ].map((group) => (
                            <div key={group.key} className="rounded-lg border border-[var(--border-hairline)] p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                                    {group.title}
                                </h3>
                                {group.items.length === 0 ? (
                                    <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                                        {pick("No scans recorded yet.", "Belum ada scan tercatat.")}
                                    </p>
                                ) : (
                                    <ul className="mt-2.5 space-y-1.5 text-sm">
                                        {group.items.map((row) => (
                                            <li key={row.name} className="flex items-center justify-between gap-2">
                                                <span className="truncate capitalize text-[var(--ink-primary)]">{row.name}</span>
                                                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ink-secondary)]">
                                                    {row.count}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Manage Dynamic Link Settings */}
                    <div className="space-y-4 border-t border-[var(--border-hairline)] pt-5">
                        <div>
                            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                                {result.link.isOwner
                                    ? pick(
                                          "Manage dynamic link (authenticated as account owner)",
                                          "Kelola link dinamis (terautentikasi sebagai pemilik akun)",
                                      )
                                    : pick(
                                          "Manage dynamic link (requires creator edit token)",
                                          "Kelola link dinamis (memerlukan token edit pembuat)",
                                      )}
                            </h3>
                            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                                {result.link.isOwner
                                    ? pick(
                                          "You own this link in your QRQuick account. You can update routing, limits, password, pause, or delete it directly.",
                                          "Anda adalah pemilik link ini di akun QRQuick. Anda dapat mengubah routing, batas klik, kata sandi, menjeda, atau menghapusnya langsung.",
                                      )
                                    : pick(
                                          "If you created this link on this browser, your private edit token is filled automatically from History.",
                                          "Jika Anda membuat link ini di browser ini, token edit privat otomatis terisi dari Riwayat.",
                                      )}
                            </p>
                        </div>

                        {!result.link.isOwner ? (
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                                <div className="flex-1 space-y-1">
                                    <label
                                        htmlFor="manage-edit-token"
                                        className="block text-xs font-medium text-[var(--ink-primary)]"
                                    >
                                        {pick("Creator edit token", "Token edit pembuat")}
                                    </label>
                                    <input
                                        id="manage-edit-token"
                                        type="password"
                                        autoComplete="off"
                                        className="qr-input font-mono text-xs"
                                        placeholder={pick("Paste creator edit token", "Tempel token edit pembuat")}
                                        value={editToken}
                                        onChange={(e) => setEditToken(e.target.value)}
                                    />
                                </div>
                                {!result.link.canManage ? (
                                    <button
                                        type="button"
                                        disabled={isLoading || !editToken.trim()}
                                        onClick={() => fetchLinkStats(result.link.shortLink, editToken)}
                                        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                                    >
                                        <KeyRound className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
                                        {pick("Unlock & Refresh", "Buka Kunci & Muat Ulang")}
                                    </button>
                                ) : null}
                            </div>
                        ) : null}

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            <div className="space-y-1">
                                <label htmlFor="manage-dest-url" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {pick("Destination URL", "URL Tujuan")}
                                </label>
                                <input
                                    id="manage-dest-url"
                                    type="url"
                                    className="qr-input text-sm"
                                    placeholder={
                                        result.link.destinationRedacted
                                            ? pick("Unlock first or enter new destination URL", "Buka kunci dulu atau masukkan URL tujuan baru")
                                            : "https://example.com"
                                    }
                                    value={editDestUrl}
                                    onChange={(e) => setEditDestUrl(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="manage-label" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {pick("Campaign label (optional)", "Label kampanye (opsional)")}
                                </label>
                                <input
                                    id="manage-label"
                                    type="text"
                                    className="qr-input text-sm"
                                    placeholder={pick("Table Tent Menu", "Menu Meja Kasir")}
                                    value={editLabel}
                                    onChange={(e) => setEditLabel(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="manage-ios-url" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {pick("iOS override URL (optional)", "URL khusus iOS (opsional)")}
                                </label>
                                <input
                                    id="manage-ios-url"
                                    type="url"
                                    className="qr-input text-sm"
                                    placeholder="https://apps.apple.com/..."
                                    value={editIosUrl}
                                    onChange={(e) => setEditIosUrl(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="manage-android-url" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {pick("Android override URL (optional)", "URL khusus Android (opsional)")}
                                </label>
                                <input
                                    id="manage-android-url"
                                    type="url"
                                    className="qr-input text-sm"
                                    placeholder="https://play.google.com/..."
                                    value={editAndroidUrl}
                                    onChange={(e) => setEditAndroidUrl(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="manage-max-clicks" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {pick("Max click limit (blank for unlimited)", "Batas maksimal klik (kosongkan jika tanpa batas)")}
                                </label>
                                <input
                                    id="manage-max-clicks"
                                    type="number"
                                    min={1}
                                    max={1000000}
                                    className="qr-input text-sm tabular-nums"
                                    placeholder={pick("e.g. 500", "mis. 500")}
                                    value={editMaxClicks}
                                    onChange={(e) => setEditMaxClicks(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="manage-expires" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {pick("Expiration date (blank for never)", "Tanggal kedaluwarsa (kosongkan jika permanen)")}
                                </label>
                                <input
                                    id="manage-expires"
                                    type="datetime-local"
                                    className="qr-input text-sm"
                                    value={editExpiresAt}
                                    onChange={(e) => setEditExpiresAt(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1 md:col-span-2">
                                <label htmlFor="manage-password" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {result.link.hasPassword
                                        ? pick(
                                              "Replace link password (leave blank to keep current password)",
                                              "Ganti kata sandi link (biarkan kosong untuk mempertahankan sandi saat ini)",
                                          )
                                        : pick("Set link password (min 4 characters, optional)", "Atur kata sandi link (min 4 karakter, opsional)")}
                                </label>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <input
                                        id="manage-password"
                                        type="password"
                                        autoComplete="new-password"
                                        className="qr-input text-sm"
                                        placeholder={pick("New password (4-72 chars)", "Kata sandi baru (4-72 karakter)")}
                                        value={editPassword}
                                        onChange={(e) => setEditPassword(e.target.value)}
                                    />
                                    {result.link.hasPassword ? (
                                        <button
                                            type="button"
                                            disabled={isSaving || !hasEditAuth}
                                            onClick={() =>
                                                handleUpdateLink(
                                                    { password: null },
                                                    pick("Password protection removed.", "Proteksi kata sandi dihapus."),
                                                )
                                            }
                                            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                                        >
                                            <Unlock className="h-4 w-4" aria-hidden="true" />
                                            {pick("Remove password", "Hapus sandi")}
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                            <button
                                type="button"
                                disabled={isSaving || !hasEditAuth}
                                onClick={handleSaveAllSettings}
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                            >
                                <Save className="h-4 w-4" aria-hidden="true" />
                                {pick("Save settings", "Simpan pengaturan")}
                            </button>
                            <button
                                type="button"
                                disabled={isSaving || !hasEditAuth}
                                onClick={() =>
                                    handleUpdateLink(
                                        { isActive: !result.link.isActive },
                                        result.link.isActive
                                            ? pick("Link paused.", "Link dijeda.")
                                            : pick("Link resumed.", "Link diaktifkan kembali."),
                                    )
                                }
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                            >
                                {result.link.isActive ? (
                                    <>
                                        <Pause className="h-4 w-4" aria-hidden="true" />
                                        {pick("Pause link", "Jeda link")}
                                    </>
                                ) : (
                                    <>
                                        <Play className="h-4 w-4" aria-hidden="true" />
                                        {pick("Resume link", "Aktifkan link")}
                                    </>
                                )}
                            </button>
                            {confirmDelete ? (
                                <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3 py-1.5">
                                    <span className="text-xs font-semibold text-[var(--status-danger)]">
                                        {pick("Delete permanently?", "Hapus permanen?")}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={handleDeleteLink}
                                        className="inline-flex min-h-11 items-center gap-1 rounded-md bg-[var(--status-danger-solid)] px-3 text-xs font-semibold text-white hover:bg-[var(--status-danger-solid-hover)] disabled:opacity-45"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        {pick("Confirm delete", "Konfirmasi hapus")}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => setConfirmDelete(false)}
                                        className="inline-flex min-h-11 items-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                    >
                                        {pick("Cancel", "Batal")}
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    disabled={isSaving || !hasEditAuth}
                                    onClick={() => setConfirmDelete(true)}
                                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--status-danger)] px-4 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] disabled:opacity-45"
                                >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    {pick("Delete link", "Hapus link")}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            ) : !isLoading && !error && !decodedExternal ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                    <BarChart3 className="mx-auto h-10 w-10 text-[var(--ink-secondary)]" aria-hidden="true" />
                    <p className="mt-3 text-base font-semibold text-[var(--ink-primary)]">
                        {pick("Ready to inspect scan analytics", "Siap memeriksa analitik scan")}
                    </p>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        {pick(
                            "Enter a QRQuick short code, upload a QR image, or use your camera above.",
                            "Masukkan kode pendek QRQuick, unggah gambar QR, atau gunakan kamera di atas.",
                        )}
                    </p>
                </div>
            ) : null}
        </div>
    );
}
