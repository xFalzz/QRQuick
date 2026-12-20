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
    Lock,
    Pause,
    Play,
    RefreshCw,
    Save,
    Search,
    Smartphone,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import { extractShortCodeFromInput } from "@/lib/url-validation";
import {
    findEditTokenByShortCode,
    removeHistoryEntry,
    updateHistoryEntry,
} from "@/features/qr-studio/history-store";
import { useLang } from "@/components/LanguageProvider";

const ALLOWED_SCAN_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_DECODE_DIMENSION = 2048;

export default function TrackingPanel({ initialCode = "", onNotify, onHistoryChanged }) {
    const { pick } = useLang();
    const [lookupInput, setLookupInput] = useState(initialCode);
    const [dragActive, setDragActive] = useState(false);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [decodedExternal, setDecodedExternal] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [result, setResult] = useState(null);

    // Camera scanner state
    const [cameraActive, setCameraActive] = useState(false);
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const rafRef = useRef(null);

    // Dynamic Link Management state
    const [editToken, setEditToken] = useState("");
    const [editDestUrl, setEditDestUrl] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [copiedExternal, setCopiedExternal] = useState(false);

    const stopCamera = useCallback(() => {
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
        setCameraActive(false);
    }, []);

    useEffect(() => {
        return () => {
            stopCamera();
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [stopCamera, previewUrl]);

    const fetchLinkStats = useCallback(async (shortCode) => {
        setIsLoading(true);
        setError(null);
        setDecodedExternal(null);

        try {
            const response = await fetch(`/api/links/${encodeURIComponent(shortCode)}`, {
                signal: AbortSignal.timeout(10_000),
            });
            const data = await response.json();

            if (!response.ok) {
                setResult(null);
                setError(data?.message || "No tracking data found for this short code.");
                return;
            }

            setResult(data);
            setEditDestUrl(data.link.longLink);
            setConfirmDelete(false);
            const localToken = findEditTokenByShortCode(data.link.shortLink);
            setEditToken(localToken || "");
        } catch (err) {
            setResult(null);
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setError("Request timed out while loading analytics. Please try again.");
            } else {
                setError("Could not reach the tracking service. Please try again.");
            }
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!initialCode) return;
        let active = true;
        fetch(`/api/links/${encodeURIComponent(initialCode)}`, {
            signal: AbortSignal.timeout(10_000),
        })
            .then(async (response) => {
                const data = await response.json();
                if (!active) return;
                if (!response.ok) {
                    setResult(null);
                    setError(data?.message || "No tracking data found for this short code.");
                    return;
                }
                setResult(data);
                setEditDestUrl(data.link.longLink);
                setEditToken(findEditTokenByShortCode(data.link.shortLink) || "");
            })
            .catch(() => {
                if (!active) return;
                setResult(null);
                setError("Could not reach the tracking service. Please try again.");
            });
        return () => {
            active = false;
        };
    }, [initialCode]);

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
            } else {
                setResult(null);
                setDecodedExternal(rawText);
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
                    ? "That URL belongs to another website. Tracking works only for QRQuick dynamic short links."
                    : "Enter a valid QRQuick short code (for example, Ab3k9Zx2) or full QRQuick short URL.",
            );
            return;
        }
        fetchLinkStats(parsed.shortCode);
    };

    const handleQrImageFile = async (file) => {
        if (!file) return;
        if (!ALLOWED_SCAN_MIMES.has(file.type)) {
            setError("Upload a PNG, JPG, or WEBP image containing a QR code.");
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError("Image file must be 5MB or smaller.");
            return;
        }

        if (previewUrl) URL.revokeObjectURL(previewUrl);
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
                setError("Could not detect a QR code in this image. Ensure the code is sharp and uncropped.");
                setIsLoading(false);
                return;
            }

            resolveDecodedText(code.data);
        } catch {
            setError("Failed to read that image file. Try a standard PNG or JPG screenshot.");
            setIsLoading(false);
        }
    };

    const startCameraScanner = async () => {
        setError(null);
        setDecodedExternal(null);
        if (!navigator.mediaDevices?.getUserMedia) {
            setError("Camera scanning is not supported in this browser. Upload a QR image instead.");
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment" },
                audio: false,
            });
            streamRef.current = stream;
            setCameraActive(true);

            const { default: jsQR } = await import("jsqr");
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d", { willReadFrequently: true });

            const scanFrame = () => {
                const video = videoRef.current;
                if (!streamRef.current) return;

                if (video && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
                    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
                    canvas.width = Math.round(video.videoWidth * scale);
                    canvas.height = Math.round(video.videoHeight * scale);
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const code = jsQR(img.data, img.width, img.height);
                    if (code?.data) {
                        stopCamera();
                        onNotify("success", "QR code scanned from camera.");
                        resolveDecodedText(code.data);
                        return;
                    }
                }
                rafRef.current = requestAnimationFrame(scanFrame);
            };

            requestAnimationFrame(() => {
                if (videoRef.current && streamRef.current) {
                    videoRef.current.srcObject = streamRef.current;
                    videoRef.current.play().catch(() => {});
                }
                rafRef.current = requestAnimationFrame(scanFrame);
            });
        } catch {
            stopCamera();
            setError("Camera access was denied or unavailable. Grant permission or upload a QR image.");
        }
    };

    const handleUpdateLink = async (patchPayload, successMsg) => {
        if (!result?.link?.shortLink) return;
        const canManage = Boolean(result?.link?.isOwner || editToken.trim());
        if (!canManage) {
            onNotify("error", "Sign in as owner or enter your private edit token to modify this dynamic QR.");
            return;
        }
        setIsSaving(true);
        try {
            const headers = { "Content-Type": "application/json" };
            if (editToken.trim()) headers["X-Edit-Token"] = editToken.trim();
            const res = await fetch(`/api/links/${encodeURIComponent(result.link.shortLink)}`, {
                method: "PATCH",
                headers,
                body: JSON.stringify(patchPayload),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await res.json();
            if (!res.ok) {
                onNotify("error", data?.message || "Failed to update link.");
                return;
            }
            setResult((prev) => (prev ? { ...prev, link: data } : prev));
            updateHistoryEntry(data.shortLink, { longLink: data.longLink, isActive: data.isActive });
            onHistoryChanged?.();
            onNotify("success", successMsg);
        } catch {
            onNotify("error", "Network error while updating link.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteLink = async () => {
        if (!result?.link?.shortLink) return;
        if (!result?.link?.isOwner && !editToken.trim()) return;
        setIsSaving(true);
        try {
            const headers = {};
            if (editToken.trim()) headers["X-Edit-Token"] = editToken.trim();
            const res = await fetch(`/api/links/${encodeURIComponent(result.link.shortLink)}`, {
                method: "DELETE",
                headers,
                signal: AbortSignal.timeout(10_000),
            });
            const data = await res.json();
            if (!res.ok) {
                onNotify("error", data?.message || "Could not delete link.");
                return;
            }
            removeHistoryEntry(result.link.shortLink);
            onHistoryChanged?.();
            setResult(null);
            setConfirmDelete(false);
            setLookupInput("");
            onNotify("success", "Dynamic QR link deleted permanently.");
        } catch {
            onNotify("error", "Network error while deleting link.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleExportCsv = () => {
        if (!result?.link || !result?.analytics) return;
        const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
        const lines = [
            ["Metric", "Value"].map(escapeCsv).join(","),
            ["Short Code", result.link.shortLink].map(escapeCsv).join(","),
            ["Destination URL", result.link.longLink].map(escapeCsv).join(","),
            ["Status", result.link.isActive ? "Active" : "Paused"].map(escapeCsv).join(","),
            ["Total Scans", result.analytics.totalScans].map(escapeCsv).join(","),
            ["Scans (30d)", result.analytics.scansLast30Days].map(escapeCsv).join(","),
            ["Unique Visitors (30d)", result.analytics.uniqueScans30Days].map(escapeCsv).join(","),
            "",
            ["Date (UTC)", "Scans"].map(escapeCsv).join(","),
            ...result.analytics.daily.map((d) => [d.date, d.scans].map(escapeCsv).join(",")),
        ];
        const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `qrquick-analytics-${result.link.shortLink}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        onNotify?.("success", pick("Exported analytics CSV.", "CSV analitik berhasil diekspor."));
    };

    const maxDaily = result?.analytics?.daily
        ? Math.max(1, ...result.analytics.daily.map((d) => d.scans))
        : 1;

    return (
        <div className="space-y-6">
            {/* Lookup & Scanner Controls */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Manual Short Code Lookup */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        Look up by short code
                    </h2>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        Paste a QRQuick short code or full URL to inspect live scan analytics.
                    </p>
                    <form onSubmit={handleManualSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
                        <label htmlFor="tracking-code-input" className="sr-only">
                            Short code or QRQuick URL
                        </label>
                        <input
                            id="tracking-code-input"
                            type="text"
                            className="qr-input font-mono text-sm"
                            placeholder="e.g. summer-menu or https://qrquicks.vercel.app/..."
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
                            Inspect
                        </button>
                    </form>
                </div>

                {/* Upload QR Image or Live Camera Scanner */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                Scan QR image or camera
                            </h2>
                            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                                Upload a QR image or scan a printed code directly.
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
                                    Stop camera
                                </>
                            ) : (
                                <>
                                    <Camera className="h-4 w-4" aria-hidden="true" />
                                    Use camera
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
                                Point your camera at a QR code to decode automatically.
                            </p>
                        </div>
                    ) : previewUrl ? (
                        <div className="mt-4 flex items-center gap-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={previewUrl}
                                alt="Uploaded QR code"
                                width={80}
                                height={80}
                                className="h-20 w-20 rounded-md bg-white object-contain p-1"
                            />
                            <div className="min-w-0 flex-1 text-sm">
                                <p className="font-medium text-[var(--ink-primary)]">QR image decoded</p>
                                <p className="text-xs text-[var(--ink-secondary)]">Upload another image or inspect results below.</p>
                            </div>
                            <button
                                type="button"
                                aria-label="Clear uploaded QR image"
                                onClick={() => {
                                    URL.revokeObjectURL(previewUrl);
                                    setPreviewUrl(null);
                                }}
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
                            <p className="mt-2 text-sm text-[var(--ink-primary)]">Drag a QR image here, or</p>
                            <label
                                htmlFor="tracking-qr-upload"
                                className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-[var(--ink-primary)] px-4 text-xs font-semibold text-[var(--bg-surface)] focus-within:ring-2 focus-within:ring-[var(--brand-accent)]"
                            >
                                Choose PNG / JPG / WEBP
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
                            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">Max 5MB · Decoded privately in your browser</p>
                        </div>
                    )}
                </div>
            </div>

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
                    <h3 className="text-base font-semibold text-[var(--ink-primary)]">Decoded non-tracked QR payload</h3>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        This QR code does not point to a QRQuick dynamic short link, so click stats are not recorded. Here is its decoded content:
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
                                    setTimeout(() => setCopiedExternal(false), 2000);
                                } catch {
                                    // ignore
                                }
                            }}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)]"
                        >
                            {copiedExternal ? <Check className="h-3.5 w-3.5 text-[var(--status-good)]" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedExternal ? "Copied" : "Copy"}
                        </button>
                    </div>
                </div>
            ) : null}

            {/* Analytics Results */}
            {result ? (
                <div className="space-y-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-lg font-bold text-[var(--ink-primary)]">
                                    /{result.link.shortLink}
                                </span>
                                <span
                                    className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                                        result.link.isActive
                                            ? "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                            : "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                                    }`}
                                >
                                    {result.link.isActive ? "Active" : "Paused"}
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
                                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--ink-secondary)]">
                                        Max {result.link.maxClicks}
                                    </span>
                                ) : null}
                                {result.link.iosUrl || result.link.androidUrl ? (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--status-good-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-good)]">
                                        <Smartphone className="h-3 w-3" aria-hidden="true" />
                                        {pick("Smart Routing", "Routing Perangkat")}
                                    </span>
                                ) : null}
                            </div>
                            <a
                                href={result.link.longLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex max-w-full items-center gap-1.5 break-all text-sm text-[var(--brand-accent)] hover:underline"
                            >
                                <span>{result.link.longLink}</span>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            </a>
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
                                onClick={() => fetchLinkStats(result.link.shortLink)}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                                {pick("Refresh", "Segarkan")}
                            </button>
                        </div>
                    </div>

                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">Total scans</p>
                            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--ink-primary)]">
                                {result.analytics.totalScans}
                            </p>
                        </div>
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">Scans (last 30 days)</p>
                            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--ink-primary)]">
                                {result.analytics.scansLast30Days}
                            </p>
                        </div>
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">Unique visitors (30d)</p>
                            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--ink-primary)]">
                                {result.analytics.uniqueScans30Days}
                            </p>
                        </div>
                    </div>

                    {/* 14-Day Scan Activity Chart */}
                    <div>
                        <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Scans over last 14 days (UTC)</h3>
                        <div className="mt-3 grid h-36 grid-cols-14 items-end gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                            {result.analytics.daily.map((day) => {
                                const heightPct = Math.max(6, Math.round((day.scans / maxDaily) * 100));
                                return (
                                    <div
                                        key={day.date}
                                        title={`${day.date}: ${day.scans} scans`}
                                        className="flex h-full flex-col items-center justify-end gap-1"
                                    >
                                        <span className="font-mono text-[10px] tabular-nums text-[var(--ink-secondary)]">
                                            {day.scans > 0 ? day.scans : ""}
                                        </span>
                                        <div
                                            className="w-full rounded-t bg-[var(--brand-solid)] transition-all"
                                            style={{
                                                height: day.scans > 0 ? `${heightPct}%` : "4px",
                                                opacity: day.scans > 0 ? 1 : 0.25,
                                            }}
                                        />
                                        <span className="font-mono text-[10px] tabular-nums text-[var(--ink-secondary)]">
                                            {day.date.slice(8)}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Breakdowns */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        {[
                            { title: "Devices", items: result.analytics.devices },
                            { title: "Browsers", items: result.analytics.browsers },
                            { title: "Countries", items: result.analytics.countries },
                        ].map((group) => (
                            <div key={group.title} className="rounded-lg border border-[var(--border-hairline)] p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                                    {group.title}
                                </h3>
                                {group.items.length === 0 ? (
                                    <p className="mt-2 text-xs text-[var(--ink-secondary)]">No scans recorded yet.</p>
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

                    {/* Manage Destination URL (Edit / Pause / Delete with Edit Token) */}
                    <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
                        <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                            {result.link.isOwner
                                ? pick("Manage dynamic link (authenticated as account owner)", "Kelola link dinamis (terautentikasi sebagai pemilik akun)")
                                : pick("Manage dynamic link (requires creator edit token)", "Kelola link dinamis (memerlukan token edit pembuat)")}
                        </h3>
                        <p className="text-xs text-[var(--ink-secondary)]">
                            {result.link.isOwner
                                ? pick("You own this link in your QRQuick account. You can update, pause, or delete it directly.", "Anda adalah pemilik link ini di akun QRQuick. Anda dapat mengubah, menjeda, atau menghapusnya langsung.")
                                : pick("If you created this link on this browser, your private edit token is filled automatically from History.", "Jika Anda membuat link ini di browser ini, token edit privat otomatis terisi dari Riwayat.")}
                        </p>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            <div className="space-y-1">
                                <label htmlFor="manage-edit-token" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    Edit token
                                </label>
                                <input
                                    id="manage-edit-token"
                                    type="password"
                                    className="qr-input font-mono text-xs"
                                    placeholder="Paste creator edit token"
                                    value={editToken}
                                    onChange={(e) => setEditToken(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="manage-dest-url" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    Destination URL
                                </label>
                                <input
                                    id="manage-dest-url"
                                    type="url"
                                    className="qr-input text-sm"
                                    value={editDestUrl}
                                    onChange={(e) => setEditDestUrl(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                            <button
                                type="button"
                                disabled={isSaving || (!result.link.isOwner && !editToken.trim())}
                                onClick={() => handleUpdateLink({ longLink: editDestUrl }, "Destination URL updated.")}
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                            >
                                <Save className="h-4 w-4" aria-hidden="true" />
                                Save destination
                            </button>
                            <button
                                type="button"
                                disabled={isSaving || (!result.link.isOwner && !editToken.trim())}
                                onClick={() =>
                                    handleUpdateLink(
                                        { isActive: !result.link.isActive },
                                        result.link.isActive ? "Link paused." : "Link resumed.",
                                    )
                                }
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                            >
                                {result.link.isActive ? (
                                    <>
                                        <Pause className="h-4 w-4" aria-hidden="true" />
                                        Pause link
                                    </>
                                ) : (
                                    <>
                                        <Play className="h-4 w-4" aria-hidden="true" />
                                        Resume link
                                    </>
                                )}
                            </button>
                            {confirmDelete ? (
                                <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3 py-1">
                                    <span className="text-xs font-semibold text-[var(--status-danger)]">
                                        Delete permanently?
                                    </span>
                                    <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={handleDeleteLink}
                                        className="inline-flex min-h-9 items-center gap-1 rounded-md bg-[var(--status-danger)] px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-45"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        Confirm delete
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => setConfirmDelete(false)}
                                        className="inline-flex min-h-9 items-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    disabled={isSaving || (!result.link.isOwner && !editToken.trim())}
                                    onClick={() => setConfirmDelete(true)}
                                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--status-danger)] px-4 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] disabled:opacity-45"
                                >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    Delete link
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            ) : !isLoading && !error && !decodedExternal ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                    <BarChart3 className="mx-auto h-10 w-10 text-[var(--ink-secondary)]" aria-hidden="true" />
                    <p className="mt-3 text-base font-semibold text-[var(--ink-primary)]">
                        Ready to inspect scan analytics
                    </p>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        Enter a QRQuick short code, upload a QR image, or use your camera above.
                    </p>
                </div>
            ) : null}
        </div>
    );
}
