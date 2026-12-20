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
    KeyRound,
    RefreshCw,
    ShieldAlert,
} from "lucide-react";
import { EXPORT_SIZES } from "./presets";
import { evaluateScannability } from "@/lib/qr-scannability";
import { exportStandeePdf, exportStickerSheetPdf } from "@/lib/pdf-export";
import { triggerBlobDownload } from "@/lib/utils";
import { useLang } from "@/components/LanguageProvider";

const SAMPLE_DATA = "https://qrquicks.vercel.app/";
const RASTERIZED_LOGO_CACHE = new Map();

/**
 * Validates and normalizes any center logo into a reliable PNG data URL for canvas rendering.
 * Rasterizing SVG data URLs avoids nested SVG-in-IMG quirks across WebKit/Chromium while
 * saveAsBlob: false keeps qr-code-styling fully compliant with strict connect-src 'self' CSP.
 */
async function resolveCanvasLogoDataUrl(logoDataUrl) {
    if (!logoDataUrl) return "";
    if (RASTERIZED_LOGO_CACHE.has(logoDataUrl)) {
        return RASTERIZED_LOGO_CACHE.get(logoDataUrl);
    }

    const img = new Image();
    if (!logoDataUrl.startsWith("data:")) {
        img.crossOrigin = "anonymous";
    }

    await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Logo image failed to load."));
        img.src = logoDataUrl;
    });

    const natW = img.naturalWidth || img.width || 256;
    const natH = img.naturalHeight || img.height || 256;
    if (natW <= 0 || natH <= 0) {
        throw new Error("Logo image has invalid dimensions.");
    }

    let resolved = logoDataUrl;
    if (logoDataUrl.startsWith("data:image/svg+xml")) {
        const target = 512;
        const scale = target / Math.max(natW, natH);
        const w = Math.max(1, Math.round(natW * scale));
        const h = Math.max(1, Math.round(natH * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolved = canvas.toDataURL("image/png");
    }

    if (RASTERIZED_LOGO_CACHE.size > 24) {
        RASTERIZED_LOGO_CACHE.clear();
    }
    RASTERIZED_LOGO_CACHE.set(logoDataUrl, resolved);
    return resolved;
}

function buildQrOptions(size, data, design, overrideLogoUrl) {
    const activeLogo = overrideLogoUrl !== undefined ? overrideLogoUrl : design.logoDataUrl;
    const isDataUri = typeof activeLogo === "string" && activeLogo.startsWith("data:");
    const ecc = activeLogo ? "H" : design.errorCorrection || "M";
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
        image: activeLogo || undefined,
        imageOptions: {
            saveAsBlob: false,
            crossOrigin: isDataUri ? undefined : "anonymous",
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
    let canvasLogo = "";
    if (design.logoDataUrl) {
        canvasLogo = await resolveCanvasLogoDataUrl(design.logoDataUrl);
    }
    const qr = new QRCodeStyling(buildQrOptions(size, data, design, canvasLogo));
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

    // Match user's chosen paper tint instead of hardcoding #ffffff (prevents white halo on tinted presets)
    if (!design.transparentBg) {
        ctx.fillStyle = design.bgColor || "#ffffff";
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
    const { lang, pick } = useLang();
    const qrContainerRef = useRef(null);
    const qrInstanceRef = useRef(null);
    const qrClassRef = useRef(null);
    const timersRef = useRef([]);
    const onNotifyRef = useRef(onNotify);
    const pickRef = useRef(pick);

    useEffect(() => {
        onNotifyRef.current = onNotify;
        pickRef.current = pick;
    }, [onNotify, pick]);

    const [qrReady, setQrReady] = useState(false);
    const [exportSize, setExportSize] = useState(1024);
    const [isExporting, setIsExporting] = useState(false);
    const [copiedImage, setCopiedImage] = useState(false);
    const [copiedShortUrl, setCopiedShortUrl] = useState(false);
    const [copiedToken, setCopiedToken] = useState(false);

    const effectiveValue = hasActiveData ? encodedValue : SAMPLE_DATA;
    const verifyFingerprint = `${effectiveValue}|${design.dotsColor}|${design.bgColor}|${design.cornerColor}|${design.dotType}|${design.cornerType}|${design.transparentBg}|${design.errorCorrection}|${design.margin}|${design.logoPresetId || "none"}|${design.logoDataUrl ? `${design.logoDataUrl.length}:${design.logoSize}` : ""}`;

    const [scanVerify, setScanVerify] = useState({ state: "idle", forKey: "" });
    const activeScanVerify =
        hasActiveData && scanVerify.forKey === verifyFingerprint ? scanVerify : { state: "idle" };

    useEffect(() => {
        return () => {
            timersRef.current.forEach((id) => clearTimeout(id));
            timersRef.current = [];
        };
    }, []);

    const scheduleReset = (fn, ms = 2000) => {
        const id = setTimeout(fn, ms);
        timersRef.current.push(id);
    };

    const scannability = useMemo(
        () =>
            evaluateScannability({
                dotsColor: design.dotsColor,
                bgColor: design.bgColor,
                cornerColor: design.cornerColor,
                transparentBg: design.transparentBg,
                payloadLength: hasActiveData ? encodedValue.length : 0,
                lang,
            }),
        [design, encodedValue, hasActiveData, lang],
    );

    // Load QRCodeStyling module client-side once
    useEffect(() => {
        let cancelled = false;
        import("qr-code-styling").then(({ default: QRCodeStyling }) => {
            if (cancelled) return;
            qrClassRef.current = QRCodeStyling;
            setQrReady(true);
        });

        return () => {
            cancelled = true;
        };
    }, []);

    // Render live QR proof offscreen first then swap atomically (zero white flicker) + verify via jsQR
    useEffect(() => {
        if (!qrReady || !qrClassRef.current || !qrContainerRef.current) return;
        const QRCodeStyling = qrClassRef.current;

        let cancelled = false;
        let verifyTimer = null;

        const renderLiveProof = async () => {
            let safeLogo = "";
            if (design.logoDataUrl) {
                try {
                    safeLogo = await resolveCanvasLogoDataUrl(design.logoDataUrl);
                } catch {
                    safeLogo = "";
                    if (!cancelled) {
                        onNotifyRef.current(
                            "error",
                            pickRef.current(
                                "Could not decode center logo image. Rendering QR without logo.",
                                "Gagal memuat gambar logo tengah. QR tetap ditampilkan tanpa logo.",
                            ),
                        );
                    }
                }
            }
            if (cancelled) return;

            const nextInstance = new QRCodeStyling(buildQrOptions(224, effectiveValue, design, safeLogo));
            const rawBlob = await nextInstance.getRawData("png");
            if (cancelled || !qrContainerRef.current) return;

            qrInstanceRef.current = nextInstance;
            qrContainerRef.current.replaceChildren();
            nextInstance.append(qrContainerRef.current);

            if (!hasActiveData || !rawBlob) {
                return;
            }

            verifyTimer = setTimeout(async () => {
                try {
                    const { default: jsQR } = await import("jsqr");
                    if (cancelled) return;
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
                        setScanVerify({ state: "verified", forKey: verifyFingerprint });
                    } else {
                        setScanVerify({ state: "warn", forKey: verifyFingerprint });
                    }
                } catch {
                    if (!cancelled) setScanVerify({ state: "idle", forKey: "" });
                }
            }, 220);
        };

        renderLiveProof().catch((err) => {
            console.error("Live QR proof render error:", err);
        });

        return () => {
            cancelled = true;
            if (verifyTimer) clearTimeout(verifyTimer);
        };
    }, [qrReady, effectiveValue, design, hasActiveData, verifyFingerprint]);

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
                onNotify(
                    "success",
                    design.frameStyle !== "none"
                        ? pick(
                              "Downloaded vector SVG (QR matrix only; use PNG or Standee PDF to include print frame).",
                              "Vektor SVG diunduh (matriks QR saja; gunakan PNG atau Standee PDF untuk menyertakan bingkai cetak).",
                          )
                        : pick("Downloaded vector SVG.", "Vektor SVG berhasil diunduh."),
                );
                return;
            }

            const mime = format === "webp" ? "image/webp" : "image/png";
            const blob = await renderFramedBlob(QRCodeStyling, effectiveValue, design, exportSize, mime);
            triggerBlobDownload(blob, `${filename}-${exportSize}px.${format}`);
            onNotify(
                "success",
                pick(
                    `Downloaded ${exportSize}px ${format.toUpperCase()}.`,
                    `Berhasil mengunduh ${format.toUpperCase()} ${exportSize}px.`,
                ),
            );
        } catch (err) {
            console.error("Download error:", err);
            onNotify(
                "error",
                pick(
                    "Could not export QR code. Try PNG format or check your logo file.",
                    "Gagal mengekspor QR code. Coba format PNG atau periksa file logo Anda.",
                ),
            );
        } finally {
            setIsExporting(false);
        }
    };

    const handleCopyImage = async () => {
        if (!hasActiveData || !qrClassRef.current) return;
        if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
            onNotify(
                "error",
                pick(
                    "Your browser does not support copying images. Use Download PNG instead.",
                    "Browser Anda tidak mendukung salin gambar. Gunakan tombol Unduh PNG.",
                ),
            );
            return;
        }
        setIsExporting(true);
        try {
            const blob = await renderFramedBlob(qrClassRef.current, effectiveValue, design, exportSize, "image/png");
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
            setCopiedImage(true);
            onNotify(
                "success",
                pick(`Copied ${exportSize}px PNG to clipboard.`, `PNG ${exportSize}px disalin ke clipboard.`),
            );
            scheduleReset(() => setCopiedImage(false));
        } catch {
            onNotify(
                "error",
                pick(
                    "Clipboard image copy was blocked by the browser. Use Download PNG.",
                    "Salin gambar diblokir browser. Gunakan tombol Unduh PNG.",
                ),
            );
        } finally {
            setIsExporting(false);
        }
    };

    const handleExportPdf = async (kind) => {
        if (!hasActiveData || !qrClassRef.current) return;
        setIsExporting(true);
        try {
            let canvasLogo = "";
            if (design.logoDataUrl) {
                canvasLogo = await resolveCanvasLogoDataUrl(design.logoDataUrl);
            }
            const qr = new qrClassRef.current(
                buildQrOptions(1024, effectiveValue, { ...design, transparentBg: false }, canvasLogo),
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
            onNotify("success", pick("Short link copied to clipboard.", "Short link disalin ke clipboard."));
            scheduleReset(() => setCopiedShortUrl(false));
        } catch {
            onNotify("error", pick("Could not copy short link automatically.", "Tidak dapat menyalin short link otomatis."));
        }
    };

    const handleCopyEditToken = async () => {
        if (!shortLinkResult?.editToken) return;
        try {
            await navigator.clipboard.writeText(shortLinkResult.editToken);
            setCopiedToken(true);
            onNotify(
                "success",
                pick("Private edit token copied. Save it safely if you clear browser data.", "Token edit privat disalin. Simpan aman bila Anda menghapus data browser."),
            );
            scheduleReset(() => setCopiedToken(false));
        } catch {
            onNotify("error", pick("Could not copy edit token.", "Gagal menyalin token edit."));
        }
    };

    const caption = (design.frameLabel || "SCAN ME").trim().toUpperCase();

    return (
        <aside
            id="qr-print-proof"
            aria-label={pick("Live QR code proof and export", "Pratinjau QR code dan ekspor")}
            className="proof-frame self-start h-fit rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5 lg:sticky lg:top-20"
        >
            <div className="proof-scroll lg:max-h-[calc(100dvh-6.25rem)] lg:overflow-y-auto lg:pr-1">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("Print Proof", "Pratinjau Cetak")}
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
                            ? pick("Sample preview", "Contoh pratinjau")
                            : mode === "dynamic" && shortLinkResult
                              ? pick("Dynamic · Tracked", "Dinamis · Terlacak")
                              : pick("Static · Never Expires", "Statis · Permanen")}
                    </span>
                </div>

                {/* Optical Paper Mat (stays light in dark mode so proof reflects physical print) */}
                <div className="qr-paper-mat mt-3 flex flex-col items-center justify-center rounded-xl border p-3.5 sm:p-4">
                    <div
                        className={`flex max-w-full flex-col items-center transition-opacity duration-200 ${!hasActiveData ? "opacity-55" : "opacity-100"}`}
                        style={
                            design.frameStyle === "minimal-card"
                                ? {
                                      border: `3px solid ${design.frameColor}`,
                                      borderRadius: "14px",
                                      padding: "12px",
                                  }
                                : undefined
                        }
                    >
                        {design.frameStyle === "top-banner" ? (
                            <div
                                className="mb-2.5 w-full rounded-lg px-4 py-1.5 text-center font-mono text-xs font-bold tracking-wider text-white"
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
                                    ? pick(`QR code encoding ${effectiveValue}`, `QR code berisi ${effectiveValue}`)
                                    : pick(
                                          "Sample QR code preview. Enter details in the form to create your own.",
                                          "Contoh pratinjau QR code. Isi formulir di kiri untuk membuat QR Anda sendiri.",
                                      )
                            }
                            className="flex min-h-[216px] w-full max-w-[224px] items-center justify-center overflow-hidden rounded-lg sm:min-h-[224px] [&_canvas]:h-auto [&_canvas]:max-w-full"
                        />

                        {design.frameStyle === "bottom-pill" ? (
                            <div
                                className="mt-2.5 w-full rounded-full px-4 py-1.5 text-center font-mono text-xs font-bold tracking-wider text-white"
                                style={{ backgroundColor: design.frameColor }}
                            >
                                {caption}
                            </div>
                        ) : null}

                        {design.frameStyle === "minimal-card" ? (
                            <p
                                className="mt-2 text-center font-mono text-xs font-bold tracking-wider"
                                style={{ color: design.frameColor }}
                            >
                                {caption}
                            </p>
                        ) : null}
                    </div>

                    {!hasActiveData ? (
                        <p className="mt-2.5 text-center text-xs text-[#52524C]">
                            {pick(
                                "Enter details on the left to unlock print export.",
                                "Isi detail di sebelah kiri untuk membuka ekspor cetak.",
                            )}
                        </p>
                    ) : null}
                </div>

                {/* Scannability & Contrast Health Meter */}
                <div className="mt-3 space-y-2">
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
                                ? pick("Verified scannable", "Terverifikasi terbaca")
                                : pick(`Contrast ${scannability.contrastRatio}:1`, `Kontras ${scannability.contrastRatio}:1`)}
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
                                {activeScanVerify.state === "warn" ? (
                                    <li>
                                        {pick(
                                            "Decoder could not read preview. Increase contrast or reduce logo size.",
                                            "Pemindai belum dapat membaca pratinjau. Tingkatkan kontras atau perkecil ukuran logo.",
                                        )}
                                    </li>
                                ) : null}
                            </ul>
                            {scannability.status !== "good" ? (
                                <button
                                    type="button"
                                    onClick={onAutoFixContrast}
                                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-md bg-[var(--brand-solid)] px-3 py-1 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                >
                                    <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
                                    {pick("Auto-fix contrast", "Perbaiki kontras otomatis")}
                                </button>
                            ) : null}
                        </div>
                    ) : null}
                </div>

                {/* Dynamic Short Link Output Card */}
                {shortLinkResult ? (
                    <div className="animate-fade-slide-in mt-4 space-y-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--ink-primary)]">
                                {pick("Trackable short link", "Short link terlacak")}
                            </span>
                            <button
                                type="button"
                                onClick={() => onOpenTracking(shortLinkResult.shortLink)}
                                className="inline-flex min-h-9 items-center text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                            >
                                {pick("Open analytics", "Buka analitik")}
                            </button>
                        </div>
                        <div className="flex items-center gap-2">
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
                                aria-label={pick("Copy short link", "Salin short link")}
                                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]"
                            >
                                {copiedShortUrl ? (
                                    <>
                                        <Check className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                                        {pick("Copied", "Disalin")}
                                    </>
                                ) : (
                                    <>
                                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                        {pick("Copy", "Salin")}
                                    </>
                                )}
                            </button>
                        </div>

                        {shortLinkResult.editToken ? (
                            <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
                                <span className="text-[11px] text-[var(--ink-secondary)]">
                                    {pick("Guest edit token saved in browser", "Token edit tamu tersimpan di browser")}
                                </span>
                                <button
                                    type="button"
                                    onClick={handleCopyEditToken}
                                    className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                                >
                                    <KeyRound className="h-3 w-3 text-[var(--brand-accent)]" aria-hidden="true" />
                                    {copiedToken ? pick("Token copied", "Token disalin") : pick("Copy token", "Salin token")}
                                </button>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                {/* Export Resolution & Action Controls */}
                <div className="mt-3.5 space-y-2.5 border-t border-[var(--border-hairline)] pt-3.5">
                    <div className="space-y-1.5">
                        <label htmlFor="export-resolution" className="block text-xs font-medium text-[var(--ink-secondary)]">
                            {pick("Export resolution (PNG / WEBP)", "Resolusi ekspor (PNG / WEBP)")}
                        </label>
                        <select
                            id="export-resolution"
                            className="qr-input text-sm"
                            value={exportSize}
                            onChange={(e) => setExportSize(Number(e.target.value))}
                        >
                            {EXPORT_SIZES.map((s) => (
                                <option key={s.value} value={s.value}>
                                    {pick(s.label, s.labelId)}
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
                        {pick(`Download PNG (${exportSize}px)`, `Unduh PNG (${exportSize}px)`)}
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
                                    {pick("Copied", "Disalin")}
                                </>
                            ) : (
                                <>
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                    {pick("Copy", "Salin")}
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
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:opacity-45 sm:px-3"
                        >
                            <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <span className="truncate">{pick("Standee PDF (A6)", "Standee PDF (A6)")}</span>
                        </button>
                        <button
                            type="button"
                            disabled={!hasActiveData || isExporting}
                            onClick={() => handleExportPdf("stickers")}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:opacity-45 sm:px-3"
                        >
                            <Grid2X2 className="h-3.5 w-3.5 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <span className="truncate">{pick("A4 Stickers (12x)", "Stiker A4 (12x)")}</span>
                        </button>
                    </div>
                </div>
            </div>
        </aside>
    );
}
