"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Palette, Trash2, Upload } from "lucide-react";
import { BUILTIN_LOGO_PRESETS, DESIGN_PRESETS, FRAME_STYLES } from "./presets";
import { isValidHexColor } from "@/lib/qr-scannability";

function ColorInput({ id, label, value, onChange, disabled = false }) {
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
                    aria-label={`${label} swatch picker`}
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

export default function QrDesignStudio({ design, onChange, onLogoError }) {
    const [open, setOpen] = useState(true);

    const handleLogoUpload = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
        if (!allowedTypes.includes(file.type)) {
            onLogoError("Upload a PNG, JPG, WEBP, or SVG logo file.");
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            onLogoError("Logo file must be 2MB or smaller.");
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            onChange({
                logoDataUrl: String(reader.result || ""),
                logoPresetId: "custom",
                errorCorrection: "H",
            });
        };
        reader.readAsDataURL(file);
        event.target.value = "";
    };

    return (
        <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls="design-studio-panel"
                className="flex min-h-11 w-full items-center justify-between rounded-lg text-left font-semibold text-[var(--ink-primary)]"
            >
                <span className="inline-flex items-center gap-2 text-base">
                    <Palette className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                    Design & Branding Studio
                </span>
                {open ? (
                    <ChevronUp className="h-5 w-5 text-[var(--ink-secondary)]" aria-hidden="true" />
                ) : (
                    <ChevronDown className="h-5 w-5 text-[var(--ink-secondary)]" aria-hidden="true" />
                )}
            </button>

            {open ? (
                <div id="design-studio-panel" className="mt-4 space-y-6">
                    {/* 1-Click Style Presets */}
                    <div>
                        <p className="mb-2 text-sm font-medium text-[var(--ink-primary)]">Quick style presets</p>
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
                                    <span className="truncate">{preset.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Color Controls (Balanced 3-column grid) */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <ColorInput
                            id="design-dots-color"
                            label="Dots color"
                            value={design.dotsColor}
                            onChange={(val) => onChange({ dotsColor: val })}
                        />
                        <ColorInput
                            id="design-corner-color"
                            label="Corner eye color"
                            value={design.cornerColor}
                            onChange={(val) => onChange({ cornerColor: val })}
                        />
                        <ColorInput
                            id="design-bg-color"
                            label="Background"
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
                        Transparent background (PNG / SVG / WEBP)
                    </label>

                    {/* Pattern Geometry & Print Controls */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <label htmlFor="design-dot-style" className="block text-sm font-medium text-[var(--ink-primary)]">
                                Dots style
                            </label>
                            <select
                                id="design-dot-style"
                                className="qr-input"
                                value={design.dotType}
                                onChange={(e) => onChange({ dotType: e.target.value })}
                            >
                                <option value="square">Square</option>
                                <option value="dots">Dots</option>
                                <option value="rounded">Rounded</option>
                                <option value="extra-rounded">Extra Rounded</option>
                                <option value="classy">Classy</option>
                                <option value="classy-rounded">Classy Rounded</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="design-corner-style" className="block text-sm font-medium text-[var(--ink-primary)]">
                                Corner eye style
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
                                <option value="square">Square</option>
                                <option value="dot">Dot</option>
                                <option value="extra-rounded">Extra Rounded</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="design-ecc" className="block text-sm font-medium text-[var(--ink-primary)]">
                                Error correction level
                            </label>
                            <select
                                id="design-ecc"
                                className="qr-input"
                                value={design.errorCorrection}
                                onChange={(e) => onChange({ errorCorrection: e.target.value })}
                            >
                                <option value="L">L: Low (7%, cleanest pattern)</option>
                                <option value="M">M: Medium (15%, balanced)</option>
                                <option value="Q">Q: Quartile (25%, durable)</option>
                                <option value="H">H: High (30%, best with logos)</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label htmlFor="design-margin" className="text-sm font-medium text-[var(--ink-primary)]">
                                    Quiet zone margin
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
                            <p className="text-sm font-medium text-[var(--ink-primary)]">Center logo (optional)</p>
                            <div className="flex items-center gap-2">
                                <label
                                    htmlFor="custom-logo-upload"
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-canvas)] focus-within:ring-2 focus-within:ring-[var(--brand-accent)]"
                                >
                                    <Upload className="h-4 w-4" aria-hidden="true" />
                                    Upload logo
                                    <input
                                        id="custom-logo-upload"
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                        onChange={handleLogoUpload}
                                        className="sr-only"
                                    />
                                </label>
                                {design.logoDataUrl ? (
                                    <button
                                        type="button"
                                        onClick={() => onChange({ logoDataUrl: "", logoPresetId: "none" })}
                                        aria-label="Remove center logo"
                                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)]"
                                    >
                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                        Remove
                                    </button>
                                ) : null}
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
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
                                        className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                                            active
                                                ? "border-[var(--brand-solid)] bg-[var(--brand-solid)] text-white"
                                                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]"
                                        }`}
                                    >
                                        {logo.dataUrl ? (
                                            /* eslint-disable-next-line @next/next/no-img-element */
                                            <img src={logo.dataUrl} alt="" width={18} height={18} className="h-4.5 w-4.5 rounded" />
                                        ) : null}
                                        {logo.name}
                                    </button>
                                );
                            })}
                        </div>

                        {design.logoDataUrl ? (
                            <div className="space-y-1 pt-1">
                                <div className="flex items-center justify-between">
                                    <label htmlFor="design-logo-size" className="text-xs font-medium text-[var(--ink-secondary)]">
                                        Logo size (kept under 40% for safe scanning)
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
                                    className="h-9 w-full accent-[var(--brand-solid)]"
                                />
                            </div>
                        ) : null}
                    </div>

                    {/* CTA Print Frame */}
                    <div className="space-y-3">
                        <p className="text-sm font-medium text-[var(--ink-primary)]">Print frame & CTA caption</p>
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
                                        {frame.name}
                                    </button>
                                );
                            })}
                        </div>

                        {design.frameStyle !== "none" ? (
                            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <label htmlFor="frame-label" className="block text-sm font-medium text-[var(--ink-primary)]">
                                        Frame caption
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
                                    label="Frame color"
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
