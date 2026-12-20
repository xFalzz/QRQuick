"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
    AlertTriangle,
    Check,
    CheckCircle2,
    Contrast,
    Copy,
    Download,
    ExternalLink,
    FileText,
    Grid2X2,
    RefreshCw,
    ShieldAlert,
} from "lucide-react";
import { EXPORT_SIZES } from "./presets";
import { evaluateScannability } from "@/lib/qr-scannability";
import { exportStandeePdf, exportStickerSheetPdf } from "@/lib/pdf-export";
import { useLang } from "@/components/LanguageProvider";

const SAMPLE_DATA = "https://qrquicks.vercel.app/";

function buildQrOptions(size, data, design) {
    const ecc = design.logoDataUrl ? "H" : design.errorCorrection || "M";
    return {
        width: size,
        height: size,
        type: "canvas",
        data: data || SAMPLE_DATA,
        margin: Math.round((design.margin / 240) * size),
        qrOptions: {
            errorCorrectionLevel: ecc,
        },
        dotsOptions: {
            color: design.dotsColor,
            type: design.dotType,
        },
        cornersSquareOptions: {
            color: design.cornerColor,
            type: design.cornerType,
        },
        cornersDotOptions: {
            color: design.cornerColor,
            type: design.cornerDotType || "dot",
        },
        backgroundOptions: {
            color: design.transparentBg ? "transparent" : design.bgColor,
        },
        image: design.logoDataUrl || undefined,
        imageOptions: {
            crossOrigin: "anonymous",
            hideBackgroundDots: true,
            imageSize: design.logoSize || 0.34,
            margin: Math.max(4, Math.round(size * 0.02)),
        },
    };
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
}

async function renderFramedBlob(QRCodeStyling, data, design, size, mimeType) {
    const qr = new QRCodeStyling(buildQrOptions(size, data, design));
    const rawBlob = await qr.getRawData("png");
    if (!rawBlob) throw new Error("Failed to render QR canvas.");

    if (design.frameStyle === "none") {
        if (mimeType === "image/png") return rawBlob;
        const bitmap = await createImageBitmap(rawBlob);
        const c = document.createElement("canvas");
        c.width = size;
        c.height = size;
        const ctx = c.getContext("2d");
        ctx.drawImage(bitmap, 0, 0, size, size);
        bitmap.close();
        return new Promise((resolve, reject) =>
            c.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), mimeType, 0.96),
        );
    }

    const bitmap = await createImageBitmap(rawBlob);
    const pad = Math.round(size * 0.08);
    const bannerH = Math.round(size * 0.16);
    const totalW = size + pad * 2;
    const totalH = size + pad * 2 + bannerH;

    const canvas = document.createElement("canvas");
    canvas.width = totalW;
    canvas.height = totalH;
    const ctx = canvas.getContext("2d");

    // Outer background
    if (!design.transparentBg) {
        ctx.fillStyle = "#ffffff";
        drawRoundedRect(ctx, 0, 0, totalW, totalH, Math.round(size * 0.06));
        ctx.fill();
    }

    const caption = (design.frameLabel || "SCAN ME").trim().toUpperCase();
    const frameColor = design.frameColor || "#141413";
    const fontSize = Math.round(size * 0.065);
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (design.frameStyle === "top-banner") {
        ctx.fillStyle = frameColor;
        drawRoundedRect(ctx, pad, pad * 0.6, size, bannerH, Math.round(size * 0.04));
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(caption, totalW / 2, pad * 0.6 + bannerH / 2);
        ctx.drawImage(bitmap, pad, pad * 1.1 + bannerH, size, size);
    } else if (design.frameStyle === "bottom-pill") {
        ctx.drawImage(bitmap, pad, pad, size, size);
        const pillY = size + pad * 1.25;
        ctx.fillStyle = frameColor;
        drawRoundedRect(ctx, pad, pillY, size, bannerH * 0.88, bannerH * 0.44);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(caption, totalW / 2, pillY + bannerH * 0.44);
    } else {
        // minimal-card
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = Math.max(4, Math.round(size * 0.015));
        drawRoundedRect(ctx, pad * 0.4, pad * 0.4, totalW - pad * 0.8, totalH - pad * 0.8, Math.round(size * 0.05));
        ctx.stroke();
        ctx.drawImage(bitmap, pad, pad, size, size);
        ctx.fillStyle = frameColor;
        ctx.fillText(caption, totalW / 2, size + pad * 1.25 + bannerH * 0.45);
    }

    bitmap.close();
    return new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), mimeType, 0.96),
    );
}

export default function QrPreviewProof({
    encodedValue,
    hasActiveData,
    mode,
    shortLinkResult,
    design,
    onAutoFixContrast,
    onNotify,
    onOpenTracking,
}) {
    const { pick } = useLang();
    const qrContainerRef = useRef(null);
    const qrInstanceRef = useRef(null);
    const qrClassRef = useRef(null);

    const [exportSize, setExportSize] = useState(1024);
    const [isExporting, setIsExporting] = useState(false);
    const [copiedImage, setCopiedImage] = useState(false);
    const [copiedShortUrl, setCopiedShortUrl] = useState(false);
    const effectiveValue = hasActiveData ? encodedValue : SAMPLE_DATA;

    const [scanVerify, setScanVerify] = useState({ state: "idle", message: "", forValue: "" });
    const activeScanVerify =
        hasActiveData && scanVerify.forValue === effectiveValue
            ? scanVerify
            : { state: "idle", message: "" };

    const scannability = useMemo(
        () =>
            evaluateScannability({
                dotsColor: design.dotsColor,
                bgColor: design.bgColor,
                cornerColor: design.cornerColor,
                transparentBg: design.transparentBg,
                hasLogo: Boolean(design.logoDataUrl),
                payloadLength: hasActiveData ? encodedValue.length : 0,
            }),
        [design, encodedValue, hasActiveData],
    );

    // Initialize QRCodeStyling client-side once
    useEffect(() => {
        let cancelled = false;
        import("qr-code-styling").then(({ default: QRCodeStyling }) => {
            if (cancelled || !qrContainerRef.current) return;
            qrClassRef.current = QRCodeStyling;
            const instance = new QRCodeStyling(buildQrOptions(232, effectiveValue, design));
            qrInstanceRef.current = instance;
            qrContainerRef.current.replaceChildren();
            instance.append(qrContainerRef.current);
        });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Update live QR proof when value or design changes + verify via jsQR
    useEffect(() => {
        const instance = qrInstanceRef.current;
        if (!instance) return;

        instance.update(buildQrOptions(232, effectiveValue, design));

        if (!hasActiveData) {
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            try {
                const [{ default: jsQR }, rawBlob] = await Promise.all([
                    import("jsqr"),
                    instance.getRawData("png"),
                ]);
                if (cancelled || !rawBlob) return;
                const bitmap = await createImageBitmap(rawBlob);
                const c = document.createElement("canvas");
                c.width = bitmap.width;
                c.height = bitmap.height;
                const ctx = c.getContext("2d");
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, c.width, c.height);
                ctx.drawImage(bitmap, 0, 0);
                bitmap.close();
                const imgData = ctx.getImageData(0, 0, c.width, c.height);
                const decoded = jsQR(imgData.data, imgData.width, imgData.height);

                if (cancelled) return;
                if (decoded && decoded.data === effectiveValue) {
                    setScanVerify({
                        state: "verified",
                        message: "Verified scannable by decoder",
                        forValue: effectiveValue,
                    });
                } else {
                    setScanVerify({
                        state: "warn",
                        message: "Decoder could not read preview. Increase contrast or reduce logo size.",
                        forValue: effectiveValue,
                    });
                }
            } catch {
                if (!cancelled) setScanVerify({ state: "idle", message: "", forValue: "" });
            }
        }, 280);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [effectiveValue, design, hasActiveData]);

    const handleDownload = async (format) => {
        if (!hasActiveData || !qrClassRef.current) return;
        setIsExporting(true);
        try {
            const QRCodeStyling = qrClassRef.current;
            const filename = `qrquick-${Date.now()}`;

            if (format === "svg") {
                const svgQr = new QRCodeStyling({
                    ...buildQrOptions(exportSize, effectiveValue, design),
                    type: "svg",
                });
                await svgQr.download({ extension: "svg", name: filename });
                onNotify("success", "Downloaded vector SVG.");
                return;
            }

            const mime = format === "webp" ? "image/webp" : "image/png";
            const blob = await renderFramedBlob(QRCodeStyling, effectiveValue, design, exportSize, mime);
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = `${filename}-${exportSize}px.${format}`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            URL.revokeObjectURL(url);
            onNotify("success", `Downloaded ${exportSize}px ${format.toUpperCase()}.`);
        } catch (err) {
            console.error("Download error:", err);
            onNotify("error", "Could not export QR code. Try PNG format or check your logo file.");
        } finally {
            setIsExporting(false);
        }
    };

    const handleCopyImage = async () => {
        if (!hasActiveData || !qrClassRef.current) return;
        if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
            onNotify("error", "Your browser does not support copying images. Use Download PNG instead.");
            return;
        }
        setIsExporting(true);
        try {
            const blob = await renderFramedBlob(qrClassRef.current, effectiveValue, design, exportSize, "image/png");
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
            setCopiedImage(true);
            onNotify("success", `Copied ${exportSize}px PNG to clipboard.`);
            setTimeout(() => setCopiedImage(false), 2000);
        } catch {
            onNotify("error", "Clipboard image copy was blocked by the browser. Use Download PNG.");
        } finally {
            setIsExporting(false);
        }
    };

    const handleExportPdf = async (kind) => {
        if (!hasActiveData || !qrClassRef.current) return;
        setIsExporting(true);
        try {
            const qr = new qrClassRef.current(
                buildQrOptions(1024, effectiveValue, { ...design, transparentBg: false }),
            );
            const rawBlob = await qr.getRawData("png");
            if (!rawBlob) throw new Error("Failed to render QR PNG for PDF.");
            const dataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ""));
                reader.onerror = () => reject(new Error("Could not read QR PNG."));
                reader.readAsDataURL(rawBlob);
            });

            if (kind === "standee") {
                await exportStandeePdf({
                    qrDataUrl: dataUrl,
                    title: (design.frameLabel || "SCAN ME").trim().toUpperCase(),
                    subtitle: shortLinkResult?.label || "",
                    footerNote: shortLinkResult?.shortUrl || "",
                    accentColor: design.frameColor || design.dotsColor || "#1D4ED8",
                    paperSize: "a6",
                    fileName: `qrquick-standee-a6-${Date.now()}.pdf`,
                });
                onNotify("success", pick("Downloaded A6 Print Standee PDF.", "Standee PDF A6 berhasil diunduh."));
            } else {
                await exportStickerSheetPdf({
                    qrDataUrl: dataUrl,
                    caption: (design.frameLabel || "SCAN ME").trim().toUpperCase(),
                    cols: 3,
                    rows: 4,
                    fileName: `qrquick-stickers-a4-${Date.now()}.pdf`,
                });
                onNotify("success", pick("Downloaded A4 12-up Sticker Sheet PDF.", "Lembar Stiker A4 (12-up) PDF berhasil diunduh."));
            }
        } catch (err) {
            console.error("PDF export error:", err);
            onNotify("error", pick("Could not export PDF right now.", "Gagal mengekspor PDF saat ini."));
        } finally {
            setIsExporting(false);
        }
    };

    const handleCopyShortUrl = async () => {
        if (!shortLinkResult?.shortUrl) return;
        try {
            await navigator.clipboard.writeText(shortLinkResult.shortUrl);
            setCopiedShortUrl(true);
            onNotify("success", "Short link copied to clipboard.");
            setTimeout(() => setCopiedShortUrl(false), 2000);
        } catch {
            onNotify("error", "Could not copy short link automatically.");
        }
    };

    const caption = (design.frameLabel || "SCAN ME").trim().toUpperCase();

    return (
        <aside
            aria-label="Live QR code proof and export"
            className="proof-frame rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs lg:sticky lg:top-20"
        >
            <div className="flex items-center justify-between gap-2">
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    Print Proof
                </h2>
                <span
                    className={`inline-flex items-center rounded-md px-2.5 py-1 font-mono text-xs font-medium ${
                        !hasActiveData
                            ? "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                            : mode === "dynamic" && shortLinkResult
                              ? "bg-[var(--brand-tint)] text-[var(--brand-accent)]"
                              : "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                    }`}
                >
                    {!hasActiveData
                        ? "Sample preview"
                        : mode === "dynamic" && shortLinkResult
                          ? "Dynamic · Tracked"
                          : "Static · Never Expires"}
                </span>
            </div>

            {/* Optical Paper Mat (stays light in dark mode so proof reflects physical print) */}
            <div className="qr-paper-mat mt-4 flex flex-col items-center justify-center rounded-xl border p-6">
                <div
                    className={`flex flex-col items-center transition-opacity ${!hasActiveData ? "opacity-55" : "opacity-100"}`}
                    style={
                        design.frameStyle === "minimal-card"
                            ? {
                                  border: `3px solid ${design.frameColor}`,
                                  borderRadius: "14px",
                                  padding: "14px",
                              }
                            : undefined
                    }
                >
                    {design.frameStyle === "top-banner" ? (
                        <div
                            className="mb-3 w-full rounded-lg px-4 py-1.5 text-center font-mono text-xs font-bold tracking-wider text-white"
                            style={{ backgroundColor: design.frameColor }}
                        >
                            {caption}
                        </div>
                    ) : null}

                    <div
                        ref={qrContainerRef}
                        role="img"
                        aria-label={
                            hasActiveData
                                ? `QR code encoding ${effectiveValue}`
                                : "Sample QR code preview. Enter details in the form to create your own."
                        }
                        className="flex min-h-[232px] min-w-[232px] items-center justify-center overflow-hidden rounded-lg"
                    />

                    {design.frameStyle === "bottom-pill" ? (
                        <div
                            className="mt-3 w-full rounded-full px-4 py-1.5 text-center font-mono text-xs font-bold tracking-wider text-white"
                            style={{ backgroundColor: design.frameColor }}
                        >
                            {caption}
                        </div>
                    ) : null}

                    {design.frameStyle === "minimal-card" ? (
                        <p
                            className="mt-2.5 text-center font-mono text-xs font-bold tracking-wider"
                            style={{ color: design.frameColor }}
                        >
                            {caption}
                        </p>
                    ) : null}
                </div>

                {!hasActiveData ? (
                    <p className="mt-3 text-center text-xs text-[#52524C]">
                        Enter details on the left to unlock print export.
                    </p>
                ) : null}
            </div>

            {/* Scannability & Contrast Health Meter */}
            <div className="mt-4 space-y-2">
                <div
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                        scannability.status === "danger"
                            ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                            : scannability.status === "warning" || activeScanVerify.state === "warn"
                              ? "border-[var(--status-warn)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                    }`}
                >
                    <span className="inline-flex items-center gap-1.5">
                        {scannability.status === "danger" ? (
                            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : scannability.status === "warning" || activeScanVerify.state === "warn" ? (
                            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                        )}
                        {activeScanVerify.state === "verified" && scannability.status === "good"
                            ? "Verified scannable"
                            : `Contrast ${scannability.contrastRatio}:1`}
                    </span>
                    <span className="font-mono tabular-nums">
                        {scannability.contrastRatio}:1 · ECC {design.logoDataUrl ? "H" : design.errorCorrection}
                    </span>
                </div>

                {scannability.issues.length > 0 || activeScanVerify.state === "warn" ? (
                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--ink-secondary)]">
                        <ul className="space-y-1">
                            {scannability.issues.map((issue) => (
                                <li key={issue}>{issue}</li>
                            ))}
                            {activeScanVerify.state === "warn" ? <li>{activeScanVerify.message}</li> : null}
                        </ul>
                        {scannability.status !== "good" ? (
                            <button
                                type="button"
                                onClick={onAutoFixContrast}
                                className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-md bg-[var(--brand-solid)] px-3 py-1 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                            >
                                <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
                                Auto-fix contrast
                            </button>
                        ) : null}
                    </div>
                ) : null}
            </div>

            {/* Dynamic Short Link Output Card */}
            {shortLinkResult ? (
                <div className="mt-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-primary)]">Trackable short link</span>
                        <button
                            type="button"
                            onClick={() => onOpenTracking(shortLinkResult.shortLink)}
                            className="text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                        >
                            Open analytics
                        </button>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                        <a
                            href={shortLinkResult.shortUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-w-0 flex-1 items-center gap-1.5 truncate font-mono text-xs font-medium text-[var(--brand-accent)] hover:underline"
                        >
                            <span className="truncate">{shortLinkResult.shortUrl}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </a>
                        <button
                            type="button"
                            onClick={handleCopyShortUrl}
                            aria-label="Copy short link"
                            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]"
                        >
                            {copiedShortUrl ? (
                                <>
                                    <Check className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                                    Copied
                                </>
                            ) : (
                                <>
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                    Copy
                                </>
                            )}
                        </button>
                    </div>
                </div>
            ) : null}

            {/* Export Resolution & Action Controls */}
            <div className="mt-5 space-y-3 border-t border-[var(--border-hairline)] pt-4">
                <div className="space-y-1.5">
                    <label htmlFor="export-resolution" className="block text-xs font-medium text-[var(--ink-secondary)]">
                        Export resolution (PNG / WEBP)
                    </label>
                    <select
                        id="export-resolution"
                        className="qr-input text-sm"
                        value={exportSize}
                        onChange={(e) => setExportSize(Number(e.target.value))}
                    >
                        {EXPORT_SIZES.map((s) => (
                            <option key={s.value} value={s.value}>
                                {s.label}
                            </option>
                        ))}
                    </select>
                </div>

                <button
                    type="button"
                    disabled={!hasActiveData || isExporting}
                    onClick={() => handleDownload("png")}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                >
                    {isExporting ? (
                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <Download className="h-4 w-4" aria-hidden="true" />
                    )}
                    Download PNG ({exportSize}px)
                </button>

                <div className="grid grid-cols-3 gap-2">
                    <button
                        type="button"
                        disabled={!hasActiveData || isExporting}
                        onClick={() => handleDownload("svg")}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                    >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        SVG
                    </button>
                    <button
                        type="button"
                        disabled={!hasActiveData || isExporting}
                        onClick={() => handleDownload("webp")}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                    >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        WEBP
                    </button>
                    <button
                        type="button"
                        disabled={!hasActiveData || isExporting}
                        onClick={handleCopyImage}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                    >
                        {copiedImage ? (
                            <>
                                <Check className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                                Copied
                            </>
                        ) : (
                            <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                Copy
                            </>
                        )}
                    </button>
                </div>

                {/* Print Production PDF Exports */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                        type="button"
                        disabled={!hasActiveData || isExporting}
                        onClick={() => handleExportPdf("standee")}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                    >
                        <FileText className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
                        {pick("Standee PDF (A6)", "Standee PDF (A6)")}
                    </button>
                    <button
                        type="button"
                        disabled={!hasActiveData || isExporting}
                        onClick={() => handleExportPdf("stickers")}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                    >
                        <Grid2X2 className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
                        {pick("A4 Stickers (12x)", "Stiker A4 (12x)")}
                    </button>
                </div>
            </div>
        </aside>
    );
}
