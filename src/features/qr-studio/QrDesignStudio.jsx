"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Palette, Trash2, Upload } from "lucide-react";
import { BUILTIN_LOGO_PRESETS, DESIGN_PRESETS, FRAME_STYLES } from "./presets";
import { isValidHexColor } from "@/lib/qr-scannability";
import { useLang } from "@/components/LanguageProvider";

function ColorInput({ id, label, value, onChange, disabled = false }) {
    const { pick } = useLang();
    const [draft, setDraft] = useState(null);
    const displayValue = draft ?? value;

    const handleTextChange = (e) => {
        const next = e.target.value;
        setDraft(next);
        if (isValidHexColor(next)) {
            onChange(next.toLowerCase());
            setDraft(null);
        }
    };

    const handlePickerChange = (e) => {
        setDraft(null);
        onChange(e.target.value);
    };

    return (
        <div className="space-y-1.5">
            <label htmlFor={id} className="block text-sm font-medium text-[var(--ink-primary)]">
                {label}
            </label>
            <div className="flex items-center gap-2">
                <input
                    id={`${id}-picker`}
                    type="color"
                    disabled={disabled}
                    aria-label={pick(`${label} swatch picker`, `Pemilih warna ${label}`)}
                    value={value}
                    onChange={handlePickerChange}
                    className="h-11 w-12 shrink-0 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 disabled:opacity-40"
                />
                <input
                    id={id}
                    type="text"
                    disabled={disabled}
                    value={displayValue}
                    onChange={handleTextChange}
                    onBlur={() => setDraft(null)}
                    maxLength={7}
                    className="qr-input font-mono text-sm uppercase disabled:opacity-40"
                    placeholder="#141413"
                />
            </div>
        </div>
    );
}

/**
 * Downscales and rasterizes uploaded logo images to a safe <=384px PNG data URL via offscreen canvas.
 * Eliminates SVG script/XSS injection, keeps exports sharp up to 2048px, and avoids localStorage quota overflow.
 */
async function rasterizeLogoFile(file) {
    const maxDim = 384;
    const drawToPng = (source, width, height) => {
        const scale = Math.min(1, maxDim / Math.max(width, height));
        const w = Math.max(1, Math.round(width * scale));
        const h = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(source, 0, 0, w, h);
        return canvas.toDataURL("image/png");
    };

    if (typeof createImageBitmap === "function") {
        try {
            const bitmap = await createImageBitmap(file);
            try {
                return drawToPng(bitmap, bitmap.width, bitmap.height);
            } finally {
                bitmap.close();
            }
        } catch {
            // Fall through to HTMLImageElement decoder for edge-case JPEGs/WEBPs
        }
    }

    const objectUrl = URL.createObjectURL(file);
    try {
        const img = new Image();
        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error("Image decode failed"));
            img.src = objectUrl;
        });
        return drawToPng(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export default function QrDesignStudio({ design, onChange, onLogoError }) {
    const { pick } = useLang();
    const [open, setOpen] = useState(true);

    const handleLogoUpload = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;

        const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
        const hasAllowedExt = /\.(png|jpe?g|webp)$/i.test(file.name || "");
        if (!allowedTypes.includes(file.type) && !(file.type === "" && hasAllowedExt)) {
            onLogoError(
                pick(
                    "Upload a PNG, JPG, or WEBP logo image (SVG upload is disabled for export security).",
                    "Unggah logo berformat PNG, JPG, atau WEBP (unggahan SVG dinonaktifkan demi keamanan ekspor).",
                ),
            );
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            onLogoError(pick("Logo file must be 2 MB or smaller.", "Ukuran file logo maksimal 2 MB."));
            return;
        }

        try {
            const safePngDataUrl = await rasterizeLogoFile(file);
            onChange({
                logoDataUrl: safePngDataUrl,
                logoPresetId: "custom",
                errorCorrection: "H",
            });
        } catch {
            onLogoError(pick("Could not process this image file. Try a standard PNG or JPG.", "Gagal memproses file gambar. Gunakan PNG atau JPG standar."));
        }
    };

    return (
        <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls="design-studio-panel"
                className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between rounded-lg px-2 text-left font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
                <span className="inline-flex items-center gap-2 text-base">
                    <Palette className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                    {pick("Design & Branding Studio", "Studio Desain & Branding")}
                </span>
                {open ? (
                    <ChevronUp className="h-5 w-5 text-[var(--ink-secondary)]" aria-hidden="true" />
                ) : (
                    <ChevronDown className="h-5 w-5 text-[var(--ink-secondary)]" aria-hidden="true" />
                )}
            </button>

            {open ? (
                <div id="design-studio-panel" className="animate-fade-slide-in mt-4 space-y-6">
                    {/* 1-Click Style Presets */}
                    <div>
                        <p className="mb-2 text-sm font-medium text-[var(--ink-primary)]">
                            {pick("Quick style presets", "Preset gaya cepat")}
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {DESIGN_PRESETS.map((preset) => (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() =>
                                        onChange({
                                            dotsColor: preset.dotsColor,
                                            bgColor: preset.bgColor,
                                            transparentBg: false,
                                            cornerColor: preset.cornerColor,
                                            dotType: preset.dotType,
                                            cornerType: preset.cornerType,
                                            cornerDotType: preset.cornerDotType,
                                            frameStyle: preset.frameStyle,
                                            frameColor: preset.frameColor,
                                        })
                                    }
                                    className="flex min-h-11 items-center gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-left text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-accent)] hover:bg-[var(--bg-subtle)]"
                                >
                                    <span
                                        className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                                        style={{ backgroundColor: preset.dotsColor }}
                                        aria-hidden="true"
                                    />
                                    <span className="truncate">{pick(preset.name, preset.nameId)}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Color Controls (1 col phone -> 2 col narrow tablet -> 3 col tablet/desktop) */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
                        <ColorInput
                            id="design-dots-color"
                            label={pick("Dots color", "Warna modul")}
                            value={design.dotsColor}
                            onChange={(val) => onChange({ dotsColor: val })}
                        />
                        <ColorInput
                            id="design-corner-color"
                            label={pick("Corner eye color", "Warna sudut mata")}
                            value={design.cornerColor}
                            onChange={(val) => onChange({ cornerColor: val })}
                        />
                        <ColorInput
                            id="design-bg-color"
                            label={pick("Background", "Latar belakang")}
                            value={design.bgColor}
                            disabled={design.transparentBg}
                            onChange={(val) => onChange({ bgColor: val })}
                        />
                    </div>

                    <label htmlFor="design-transparent-bg" className="inline-flex min-h-11 items-center gap-2.5 text-sm text-[var(--ink-primary)]">
                        <input
                            id="design-transparent-bg"
                            type="checkbox"
                            className="h-4 w-4 accent-[var(--brand-solid)]"
                            checked={design.transparentBg}
                            onChange={(e) => onChange({ transparentBg: e.target.checked })}
                        />
                        {pick("Transparent background (PNG / SVG / WEBP)", "Latar belakang transparan (PNG / SVG / WEBP)")}
                    </label>

                    {/* Pattern Geometry & Print Controls */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <label htmlFor="design-dot-style" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Dots style", "Bentuk modul")}
                            </label>
                            <select
                                id="design-dot-style"
                                className="qr-input"
                                value={design.dotType}
                                onChange={(e) => onChange({ dotType: e.target.value })}
                            >
                                <option value="square">{pick("Square", "Kotak (Klasik)")}</option>
                                <option value="dots">{pick("Dots", "Titik Bulat")}</option>
                                <option value="rounded">{pick("Rounded", "Sudut Tumpul")}</option>
                                <option value="extra-rounded">{pick("Extra Rounded", "Sangat Bulat")}</option>
                                <option value="classy">{pick("Classy", "Elegan")}</option>
                                <option value="classy-rounded">{pick("Classy Rounded", "Elegan Tumpul")}</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="design-corner-style" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Corner eye style", "Bentuk sudut mata")}
                            </label>
                            <select
                                id="design-corner-style"
                                className="qr-input"
                                value={design.cornerType}
                                onChange={(e) =>
                                    onChange({
                                        cornerType: e.target.value,
                                        cornerDotType: e.target.value === "square" ? "square" : "dot",
                                    })
                                }
                            >
                                <option value="square">{pick("Square", "Kotak")}</option>
                                <option value="dot">{pick("Dot", "Lingkaran")}</option>
                                <option value="extra-rounded">{pick("Extra Rounded", "Sudut Bulat")}</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="design-ecc" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Error correction level", "Tingkat koreksi galat (ECC)")}
                            </label>
                            <select
                                id="design-ecc"
                                className="qr-input"
                                value={design.errorCorrection}
                                onChange={(e) => onChange({ errorCorrection: e.target.value })}
                            >
                                <option value="L">{pick("L: Low (7%, cleanest pattern)", "L: Rendah (7%, pola paling renggang)")}</option>
                                <option value="M">{pick("M: Medium (15%, balanced)", "M: Sedang (15%, seimbang)")}</option>
                                <option value="Q">{pick("Q: Quartile (25%, durable)", "Q: Kuartil (25%, tahan goresan)")}</option>
                                <option value="H">{pick("H: High (30%, best with logos)", "H: Tinggi (30%, terbaik untuk logo)")}</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label htmlFor="design-margin" className="text-sm font-medium text-[var(--ink-primary)]">
                                    {pick("Quiet zone margin", "Margin zona tenang")}
                                </label>
                                <span className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                                    {design.margin}px
                                </span>
                            </div>
                            <input
                                id="design-margin"
                                type="range"
                                min={4}
                                max={32}
                                step={2}
                                value={design.margin}
                                onChange={(e) => onChange({ margin: Number(e.target.value) })}
                                className="h-11 w-full accent-[var(--brand-solid)]"
                            />
                        </div>
                    </div>

                    {/* Center Logo (Optional, Zero Forced Watermark) */}
                    <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Center logo (optional)", "Logo tengah (opsional)")}
                            </p>
                            <div className="flex items-center gap-2">
                                <label
                                    htmlFor="custom-logo-upload"
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-canvas)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--brand-accent)]"
                                >
                                    <Upload className="h-4 w-4" aria-hidden="true" />
                                    {pick("Upload logo", "Unggah logo")}
                                    <input
                                        id="custom-logo-upload"
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        onChange={handleLogoUpload}
                                        className="sr-only"
                                    />
                                </label>
                                {design.logoDataUrl ? (
                                    <button
                                        type="button"
                                        onClick={() => onChange({ logoDataUrl: "", logoPresetId: "none" })}
                                        aria-label={pick("Remove center logo", "Hapus logo tengah")}
                                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)]"
                                    >
                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                        {pick("Remove", "Hapus")}
                                    </button>
                                ) : null}
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
                            {BUILTIN_LOGO_PRESETS.map((logo) => {
                                const active = design.logoPresetId === logo.id;
                                return (
                                    <button
                                        key={logo.id}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() =>
                                            onChange({
                                                logoDataUrl: logo.dataUrl,
                                                logoPresetId: logo.id,
                                                ...(logo.dataUrl ? { errorCorrection: "H" } : {}),
                                            })
                                        }
                                        className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors sm:justify-start sm:gap-2 sm:px-3 ${
                                            active
                                                ? "border-[var(--brand-solid)] bg-[var(--brand-solid)] text-white"
                                                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]"
                                        }`}
                                    >
                                        {logo.dataUrl ? (
                                            /* eslint-disable-next-line @next/next/no-img-element */
                                            <img src={logo.dataUrl} alt="" width={18} height={18} className="h-4.5 w-4.5 rounded" />
                                        ) : null}
                                        {pick(logo.name, logo.nameId)}
                                    </button>
                                );
                            })}
                        </div>

                        {design.logoDataUrl ? (
                            <div className="space-y-2 pt-1">
                                {design.logoPresetId === "custom" ? (
                                    <div className="flex items-center gap-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={design.logoDataUrl}
                                            alt={pick("Uploaded custom logo", "Logo kustom terunggah")}
                                            width={28}
                                            height={28}
                                            className="h-7 w-7 rounded border border-[var(--border-hairline)] bg-white object-contain p-0.5"
                                        />
                                        <span className="text-xs font-medium text-[var(--ink-primary)]">
                                            {pick("Custom logo active (ECC locked to H)", "Logo kustom aktif (ECC otomatis H)")}
                                        </span>
                                    </div>
                                ) : null}
                                <div className="flex items-center justify-between">
                                    <label htmlFor="design-logo-size" className="text-xs font-medium text-[var(--ink-secondary)]">
                                        {pick("Logo size (kept under 40% for safe scanning)", "Ukuran logo (dijaga di bawah 40% agar tetap terbaca)")}
                                    </label>
                                    <span className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                                        {Math.round(design.logoSize * 100)}%
                                    </span>
                                </div>
                                <input
                                    id="design-logo-size"
                                    type="range"
                                    min={0.2}
                                    max={0.4}
                                    step={0.02}
                                    value={design.logoSize}
                                    onChange={(e) => onChange({ logoSize: Number(e.target.value) })}
                                    className="h-11 w-full accent-[var(--brand-solid)]"
                                />
                            </div>
                        ) : null}
                    </div>

                    {/* CTA Print Frame */}
                    <div className="space-y-3">
                        <p className="text-sm font-medium text-[var(--ink-primary)]">
                            {pick("Print frame & CTA caption", "Bingkai cetak & teks CTA")}
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {FRAME_STYLES.map((frame) => {
                                const active = design.frameStyle === frame.id;
                                return (
                                    <button
                                        key={frame.id}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => onChange({ frameStyle: frame.id })}
                                        className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors ${
                                            active
                                                ? "border-[var(--brand-solid)] bg-[var(--brand-solid)] text-white"
                                                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                        }`}
                                    >
                                        {pick(frame.name, frame.nameId)}
                                    </button>
                                );
                            })}
                        </div>

                        {design.frameStyle !== "none" ? (
                            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <label htmlFor="frame-label" className="block text-sm font-medium text-[var(--ink-primary)]">
                                        {pick("Frame caption", "Teks bingkai")}
                                    </label>
                                    <input
                                        id="frame-label"
                                        type="text"
                                        maxLength={28}
                                        className="qr-input font-mono text-sm uppercase"
                                        placeholder="SCAN ME"
                                        value={design.frameLabel}
                                        onChange={(e) => onChange({ frameLabel: e.target.value })}
                                    />
                                </div>
                                <ColorInput
                                    id="frame-color"
                                    label={pick("Frame color", "Warna bingkai")}
                                    value={design.frameColor}
                                    onChange={(val) => onChange({ frameColor: val })}
                                />
                            </div>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </div>
    );
}
