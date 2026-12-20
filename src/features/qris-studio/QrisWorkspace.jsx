"use client";

import { useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    CheckCircle2,
    Download,
    FileText,
    RefreshCw,
    ShieldCheck,
    Upload,
} from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { buildSampleDemoQris, parseAndVerifyQris } from "@/lib/qris";
import { exportStandeePdf } from "@/lib/pdf-export";
import { triggerBlobDownload } from "@/lib/utils";

const ACCENT_PRESETS = [
    { label: "Optical Cobalt", labelId: "Biru Kobalt", value: "#1D4ED8" },
    { label: "Ink Black", labelId: "Hitam Tinta", value: "#141413" },
    { label: "Emerald Cafe", labelId: "Zamrud Kafe", value: "#047857" },
    { label: "Crimson Retail", labelId: "Merah Ritel", value: "#B91C1C" },
    { label: "Warm Espresso", labelId: "Cokelat Espresso", value: "#78350F" },
];

export default function QrisWorkspace() {
    const { lang, pick } = useLang();

    const [verified, setVerified] = useState(null);
    const [isDemo, setIsDemo] = useState(false);
    const [error, setError] = useState(null);
    const [accentColor, setAccentColor] = useState("#1D4ED8");
    const [customTitle, setCustomTitle] = useState("");
    const [customTagline, setCustomTagline] = useState("");
    const [taglineTouched, setTaglineTouched] = useState(false);
    const [paperSize, setPaperSize] = useState("a6");
    const [roundTripState, setRoundTripState] = useState({ status: "idle", verified: false });
    const [isExporting, setIsExporting] = useState(false);

    const qrMountRef = useRef(null);
    const qrDataUrlRef = useRef({ payload: "", dataUrl: "" });

    const defaultTagline = pick(
        "Scan with any QRIS banking or e-wallet app",
        "Pindai dengan aplikasi bank atau e-wallet QRIS mana pun",
    );
    const activeTagline = taglineTouched ? customTagline : defaultTagline;

    const clearVerifiedState = () => {
        qrDataUrlRef.current = { payload: "", dataUrl: "" };
        setVerified(null);
        setIsDemo(false);
        setRoundTripState({ status: "idle", verified: false });
    };

    const loadRawPayload = (rawString, demoFlag = false) => {
        // Invalidate any previously exported PNG immediately so stale QRIS payloads can never be exported
        qrDataUrlRef.current = { payload: "", dataUrl: "" };

        const parsed = parseAndVerifyQris(rawString, lang);
        if (!parsed.valid) {
            clearVerifiedState();
            setError(parsed.error);
            return;
        }
        setError(null);
        setRoundTripState({ status: "verifying", verified: false });
        setVerified(parsed);
        setIsDemo(demoFlag);
        setCustomTitle(parsed.merchantName || "MERCHANT");
    };

    const handleUploadQris = async (file) => {
        if (!file) return;
        setError(null);
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
            clearVerifiedState();
            setError(
                pick(
                    "Upload a PNG, JPG, or WEBP image of your official QRIS.",
                    "Unggah gambar QRIS resmi berformat PNG, JPG, atau WEBP.",
                ),
            );
            return;
        }
        if (file.size > 6 * 1024 * 1024) {
            clearVerifiedState();
            setError(pick("Image file must be 6 MB or smaller.", "Ukuran file gambar maksimal 6 MB."));
            return;
        }

        try {
            const [{ default: jsQR }, bitmap] = await Promise.all([
                import("jsqr"),
                createImageBitmap(file),
            ]);
            const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
            const w = Math.max(1, Math.round(bitmap.width * scale));
            const h = Math.max(1, Math.round(bitmap.height * scale));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(bitmap, 0, 0, w, h);
            bitmap.close();

            const imgData = ctx.getImageData(0, 0, w, h);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height);
            if (!decoded?.data) {
                clearVerifiedState();
                setError(
                    pick(
                        "Could not read a QR code from this image. Upload a sharper, uncropped QRIS screenshot.",
                        "QR Code tidak terbaca pada gambar ini. Unggah tangkapan layar QRIS yang lebih tajam dan tidak terpotong.",
                    ),
                );
                return;
            }
            loadRawPayload(decoded.data, false);
        } catch {
            clearVerifiedState();
            setError(pick("Failed to decode the uploaded image.", "Gagal membaca file gambar yang diunggah."));
        }
    };

    // Re-encode exact rawPayload byte-for-byte & enforce mandatory jsQR round-trip equality!
    useEffect(() => {
        if (!verified?.rawPayload || !qrMountRef.current) return;
        let cancelled = false;
        const targetPayload = verified.rawPayload;

        Promise.all([import("qr-code-styling"), import("jsqr")])
            .then(async ([{ default: QRCodeStyling }, { default: jsQR }]) => {
                if (cancelled || !qrMountRef.current) return;

                // Keep strict monochrome high-contrast square modules for banking-app compatibility
                const instance = new QRCodeStyling({
                    width: 240,
                    height: 240,
                    type: "canvas",
                    data: targetPayload,
                    margin: 10,
                    qrOptions: { errorCorrectionLevel: "Q" },
                    dotsOptions: { color: "#141413", type: "square" },
                    cornersSquareOptions: { color: "#141413", type: "square" },
                    cornersDotOptions: { color: "#141413", type: "square" },
                    backgroundOptions: { color: "#FFFFFF" },
                });

                qrMountRef.current.replaceChildren();
                instance.append(qrMountRef.current);

                // High-res 1024px verification + export source
                const hiRes = new QRCodeStyling({
                    width: 1024,
                    height: 1024,
                    type: "canvas",
                    data: targetPayload,
                    margin: 44,
                    qrOptions: { errorCorrectionLevel: "Q" },
                    dotsOptions: { color: "#141413", type: "square" },
                    cornersSquareOptions: { color: "#141413", type: "square" },
                    cornersDotOptions: { color: "#141413", type: "square" },
                    backgroundOptions: { color: "#FFFFFF" },
                });

                const blob = await hiRes.getRawData("png");
                if (cancelled) return;
                if (!blob) {
                    qrDataUrlRef.current = { payload: "", dataUrl: "" };
                    setRoundTripState({ status: "error", verified: false });
                    return;
                }

                const bitmap = await createImageBitmap(blob);
                const c = document.createElement("canvas");
                c.width = bitmap.width;
                c.height = bitmap.height;
                const ctx = c.getContext("2d");
                ctx.fillStyle = "#FFFFFF";
                ctx.fillRect(0, 0, c.width, c.height);
                ctx.drawImage(bitmap, 0, 0);
                bitmap.close();

                const imgData = ctx.getImageData(0, 0, c.width, c.height);
                const check = jsQR(imgData.data, imgData.width, imgData.height);

                if (cancelled) return;
                if (check && check.data === targetPayload) {
                    qrDataUrlRef.current = { payload: targetPayload, dataUrl: c.toDataURL("image/png") };
                    setRoundTripState({ status: "verified", verified: true });
                } else {
                    qrDataUrlRef.current = { payload: "", dataUrl: "" };
                    setRoundTripState({ status: "mismatch", verified: false });
                }
            })
            .catch(() => {
                if (cancelled) return;
                qrDataUrlRef.current = { payload: "", dataUrl: "" };
                setRoundTripState({ status: "error", verified: false });
            });

        return () => {
            cancelled = true;
        };
    }, [verified]);

    const handleExportStandeePdf = async () => {
        if (
            !verified ||
            !roundTripState.verified ||
            !qrDataUrlRef.current.dataUrl ||
            qrDataUrlRef.current.payload !== verified.rawPayload
        ) {
            return;
        }
        setError(null);
        setIsExporting(true);
        try {
            const subParts = [verified.nmid ? `NMID: ${verified.nmid}` : "", verified.merchantCity].filter(Boolean);
            await exportStandeePdf({
                qrDataUrl: qrDataUrlRef.current.dataUrl,
                title: (customTitle || verified.merchantName || "QRIS").toUpperCase(),
                subtitle: subParts.join(" · "),
                footerNote: `${activeTagline} · CRC-16 ${verified.crc}`,
                accentColor,
                paperSize,
                fileName: `qris-standee-${paperSize}-${Date.now()}.pdf`,
            });
        } catch {
            setError(
                pick(
                    "Could not generate the standee PDF. Please try again.",
                    "Gagal membuat PDF standee. Silakan coba lagi.",
                ),
            );
        } finally {
            setIsExporting(false);
        }
    };

    const handleExportCardPng = async () => {
        if (
            !verified ||
            !roundTripState.verified ||
            !qrDataUrlRef.current.dataUrl ||
            qrDataUrlRef.current.payload !== verified.rawPayload
        ) {
            return;
        }
        setError(null);
        setIsExporting(true);
        try {
            const img = new Image();
            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = reject;
                img.src = qrDataUrlRef.current.dataUrl;
            });

            const w = 1400;
            const h = 1920;
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");

            ctx.fillStyle = "#F7F6F2";
            ctx.fillRect(0, 0, w, h);

            ctx.fillStyle = "#FFFFFF";
            ctx.strokeStyle = "#DDD9CE";
            ctx.lineWidth = 4;
            ctx.fillRect(72, 72, w - 144, h - 144);
            ctx.strokeRect(72, 72, w - 144, h - 144);

            // Header bar
            ctx.fillStyle = accentColor;
            ctx.fillRect(112, 112, w - 224, 210);

            ctx.fillStyle = "#FFFFFF";
            ctx.textAlign = "center";
            ctx.font = "700 34px system-ui, sans-serif";
            ctx.fillText("QRIS · SATU QR UNTUK SEMUA", w / 2, 185);

            ctx.font = "800 54px system-ui, sans-serif";
            ctx.fillText(String(customTitle || verified.merchantName).slice(0, 28).toUpperCase(), w / 2, 268);

            // NMID + City
            ctx.fillStyle = "#52524C";
            ctx.font = "600 30px ui-monospace, monospace";
            const metaLine = [verified.nmid ? `NMID: ${verified.nmid}` : "", verified.merchantCity]
                .filter(Boolean)
                .join(" · ");
            if (metaLine) ctx.fillText(metaLine, w / 2, 388);

            // Crisp QR
            ctx.drawImage(img, (w - 1024) / 2, 430, 1024, 1024);

            // Footer
            ctx.fillStyle = "#141413";
            ctx.font = "600 32px system-ui, sans-serif";
            ctx.fillText(activeTagline.slice(0, 56), w / 2, 1550);

            ctx.fillStyle = "#52524C";
            ctx.font = "500 24px ui-monospace, monospace";
            ctx.fillText(`EMVCo CRC-16 Verified: ${verified.crc} · Original Payload Preserved`, w / 2, 1620);

            const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
            if (!blob) {
                throw new Error("Canvas export failed");
            }
            triggerBlobDownload(blob, `qris-standee-card-${Date.now()}.png`);
        } catch {
            setError(
                pick(
                    "Could not export high-resolution PNG card. Please try again.",
                    "Gagal mengekspor kartu PNG resolusi tinggi. Silakan coba lagi.",
                ),
            );
        } finally {
            setIsExporting(false);
        }
    };

    const roundTripMessage =
        roundTripState.status === "verified"
            ? pick(
                  "Byte-for-byte round-trip verified against original EMVCo payload.",
                  "Verifikasi byte-per-byte cocok 100% dengan payload EMVCo asli.",
              )
            : roundTripState.status === "verifying"
              ? pick("Verifying byte-for-byte round-trip payload...", "Memverifikasi kesesuaian payload byte-per-byte...")
              : roundTripState.status === "mismatch"
                ? pick(
                      "Round-trip decoder mismatch! Export blocked for payment safety.",
                      "Hasil pembacaan ulang tidak cocok! Ekspor diblokir demi keamanan pembayaran.",
                  )
                : pick(
                      "Could not verify the rendered QRIS image. Export blocked for payment safety.",
                      "Gagal memverifikasi ulang gambar QRIS. Ekspor diblokir demi keamanan pembayaran.",
                  );

    return (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
            {/* Left Upload + Verification + Card Styling */}
            <div className="min-w-0 space-y-5 sm:space-y-6">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("1. Upload official merchant QRIS image", "1. Unggah gambar QRIS resmi merchant")}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        {pick(
                            "Decoded 100% locally in your browser. QRQuick never alters your EMVCo payment data or sends it to any server.",
                            "Dibaca 100% secara lokal di browser Anda. QRQuick tidak pernah mengubah data pembayaran EMVCo maupun mengirimkannya ke server.",
                        )}
                    </p>

                    <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                        <label
                            htmlFor="qris-upload-input"
                            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] focus-within:ring-2 focus-within:ring-[var(--brand-accent)] focus-within:ring-offset-2 sm:w-auto"
                        >
                            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                            {pick("Upload QRIS Image (PNG/JPG)", "Unggah Gambar QRIS (PNG/JPG)")}
                            <input
                                id="qris-upload-input"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={(e) => {
                                    handleUploadQris(e.target.files?.[0]);
                                    e.target.value = "";
                                }}
                                className="sr-only"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => loadRawPayload(buildSampleDemoQris(), true)}
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] sm:w-auto"
                        >
                            {pick("Try Sample Demo QRIS", "Coba Contoh Demo QRIS")}
                        </button>
                    </div>

                    {error ? (
                        <div
                            role="alert"
                            className="mt-4 rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger)]"
                        >
                            {error}
                        </div>
                    ) : null}

                    {verified ? (
                        <div className="mt-5 rounded-xl border border-[var(--status-good)] bg-[var(--status-good-bg)] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--status-good)]">
                                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                                    {pick("EMVCo CRC-16/CCITT-FALSE Verified", "EMVCo CRC-16/CCITT-FALSE Terverifikasi")}
                                </span>
                                <span className="rounded border border-[var(--status-good)]/30 bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--status-good)]">
                                    CRC: {verified.crc}
                                </span>
                            </div>

                            {isDemo ? (
                                <p className="mt-2 text-xs font-semibold text-[var(--status-warn)]">
                                    {pick(
                                        "Demo mode active: Do not print or accept payments with this sample payload.",
                                        "Mode demo aktif: Jangan cetak atau gunakan payload contoh ini untuk transaksi nyata.",
                                    )}
                                </p>
                            ) : null}

                            <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                                <div>
                                    <dt className="text-[var(--ink-secondary)]">{pick("Merchant Name", "Nama Merchant")}</dt>
                                    <dd className="font-semibold text-[var(--ink-primary)]">{verified.merchantName}</dd>
                                </div>
                                <div>
                                    <dt className="text-[var(--ink-secondary)]">{pick("City", "Kota")}</dt>
                                    <dd className="font-semibold text-[var(--ink-primary)]">{verified.merchantCity || "-"}</dd>
                                </div>
                                <div>
                                    <dt className="text-[var(--ink-secondary)]">NMID</dt>
                                    <dd className="font-mono font-semibold text-[var(--ink-primary)]">{verified.nmid || "-"}</dd>
                                </div>
                            </dl>
                        </div>
                    ) : null}
                </div>

                {/* Standee Styling Options */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("2. Customize Cashier Standee Card", "2. Kustomisasi Kartu Standee Kasir")}
                    </h2>

                    <div className="mt-4 space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <label htmlFor="qris-title" className="block text-sm font-medium text-[var(--ink-primary)]">
                                    {pick("Merchant Display Header", "Judul Merchant di Kartu")}
                                </label>
                                <input
                                    id="qris-title"
                                    type="text"
                                    className="qr-input"
                                    placeholder="KOPI NUSANTARA"
                                    value={customTitle}
                                    onChange={(e) => setCustomTitle(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="qris-paper" className="block text-sm font-medium text-[var(--ink-primary)]">
                                    {pick("Standee PDF Paper Size", "Ukuran Kertas PDF Standee")}
                                </label>
                                <select
                                    id="qris-paper"
                                    className="qr-input"
                                    value={paperSize}
                                    onChange={(e) => setPaperSize(e.target.value)}
                                >
                                    <option value="a6">{pick("A6 Tent Card (105 x 148 mm)", "Kartu Meja A6 (105 x 148 mm)")}</option>
                                    <option value="a5">{pick("A5 Counter Standee (148 x 210 mm)", "Standee Kasir A5 (148 x 210 mm)")}</option>
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="qris-tagline" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Footer Instruction", "Catatan Bawah")}
                            </label>
                            <input
                                id="qris-tagline"
                                type="text"
                                className="qr-input"
                                value={activeTagline}
                                onChange={(e) => {
                                    setTaglineTouched(true);
                                    setCustomTagline(e.target.value);
                                }}
                            />
                        </div>

                        <div>
                            <p className="mb-2 text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Header Accent Color", "Warna Aksen Header")}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {ACCENT_PRESETS.map((preset) => (
                                    <button
                                        key={preset.value}
                                        type="button"
                                        aria-pressed={accentColor === preset.value}
                                        onClick={() => setAccentColor(preset.value)}
                                        className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-xs font-semibold ${
                                            accentColor === preset.value
                                                ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] text-[var(--brand-accent)]"
                                                : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
                                        }`}
                                    >
                                        <span
                                            className="h-3.5 w-3.5 rounded-full border border-black/20"
                                            style={{ backgroundColor: preset.value }}
                                        />
                                        {pick(preset.label, preset.labelId)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Standee Live Proof */}
            <aside className="proof-frame self-start h-fit rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs lg:sticky lg:top-20">
                <div className="proof-scroll lg:max-h-[calc(100dvh-6.25rem)] lg:overflow-y-auto lg:pr-1">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("Standee Print Proof", "Pratinjau Cetak Standee")}
                    </h2>

                    <div className="qr-paper-mat mt-4 overflow-hidden rounded-xl border p-4">
                        <div
                            className="rounded-lg px-4 py-3 text-center text-white"
                            style={{ backgroundColor: accentColor }}
                        >
                            <p className="font-mono text-[10px] font-semibold tracking-widest uppercase opacity-90">
                                QRIS · SATU QR UNTUK SEMUA
                            </p>
                            <p className="mt-0.5 truncate text-base font-extrabold tracking-tight uppercase">
                                {customTitle || verified?.merchantName || pick("YOUR MERCHANT", "NAMA MERCHANT")}
                            </p>
                        </div>

                        {verified ? (
                            <p className="mt-2.5 text-center font-mono text-[11px] text-[#52524C]">
                                {[verified.nmid ? `NMID: ${verified.nmid}` : "", verified.merchantCity].filter(Boolean).join(" · ")}
                            </p>
                        ) : null}

                        <div className="my-3 flex min-h-[240px] items-center justify-center">
                            {verified ? (
                                <div
                                    ref={qrMountRef}
                                    className="flex w-full max-w-[240px] items-center justify-center [&_canvas]:h-auto [&_canvas]:max-w-full"
                                />
                            ) : (
                                <p className="max-w-xs text-center text-xs text-[#52524C]">
                                    {pick(
                                        "Upload your merchant QRIS or click 'Try Sample Demo QRIS' to preview the verified standee.",
                                        "Unggah QRIS merchant Anda atau klik 'Coba Contoh Demo QRIS' untuk melihat pratinjau standee terverifikasi.",
                                    )}
                                </p>
                            )}
                        </div>

                        <p className="text-center text-xs font-medium text-[#141413]">{activeTagline}</p>
                    </div>

                    {/* Mandatory Byte-for-Byte Round-Trip Indicator */}
                    {verified ? (
                        <div
                            role="status"
                            className={`mt-4 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium ${
                                roundTripState.status === "verified"
                                    ? "border-[var(--status-good)] bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                    : roundTripState.status === "verifying"
                                      ? "border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                                      : "border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                            }`}
                        >
                            {roundTripState.status === "verified" ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            ) : roundTripState.status === "verifying" ? (
                                <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                            ) : (
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            )}
                            <span>{roundTripMessage}</span>
                        </div>
                    ) : null}

                    <div className="mt-4 space-y-2">
                        <button
                            type="button"
                            disabled={!verified || !roundTripState.verified || isExporting}
                            onClick={handleExportStandeePdf}
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                        >
                            {isExporting ? (
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <FileText className="h-4 w-4" aria-hidden="true" />
                            )}
                            {pick(`Download Standee PDF (${paperSize.toUpperCase()})`, `Unduh Standee PDF (${paperSize.toUpperCase()})`)}
                        </button>
                        <button
                            type="button"
                            disabled={!verified || !roundTripState.verified || isExporting}
                            onClick={handleExportCardPng}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                        >
                            <Download className="h-4 w-4" aria-hidden="true" />
                            {pick("Download High-Res Card PNG", "Unduh Kartu PNG Resolusi Tinggi")}
                        </button>
                    </div>
                </div>
            </aside>
        </div>
    );
}
