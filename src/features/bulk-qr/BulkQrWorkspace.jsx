"use client";

import { useMemo, useState } from "react";
import { Archive, CheckCircle2, FileSpreadsheet, RefreshCw, Trash2, Upload } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { getContrastRatio } from "@/lib/qr-scannability";

const MAX_ROWS = 100;

const SAMPLE_CSV = `table-01,https://example.com/menu?table=1
table-02,https://example.com/menu?table=2
table-03,https://example.com/menu?table=3
table-04,https://example.com/menu?table=4
wifi-lobby,WIFI:T:WPA;S:HotelLobby;P:Welcome2026;;`;

function parseBulkLines(rawText) {
    const lines = String(rawText || "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    const rows = [];
    for (let i = 0; i < lines.length && rows.length < MAX_ROWS; i += 1) {
        const line = lines[i];
        // Skip common CSV header row
        if (i === 0 && /^(label|name|filename|title)\s*,\s*(url|value|data|content)/i.test(line)) {
            continue;
        }
        const commaIdx = line.indexOf(",");
        let label = "";
        let value = "";
        if (commaIdx > 0 && !line.startsWith("http://") && !line.startsWith("https://") && !line.startsWith("WIFI:")) {
            label = line.slice(0, commaIdx).replace(/^"|"$/g, "").trim();
            value = line.slice(commaIdx + 1).replace(/^"|"$/g, "").trim();
        } else {
            label = `qr-${String(rows.length + 1).padStart(3, "0")}`;
            value = line.replace(/^"|"$/g, "").trim();
        }
        if (!value) continue;
        const safeFileName =
            label
                .toLowerCase()
                .replace(/[^a-z0-9-_]+/g, "-")
                .replace(/^-|-$/g, "")
                .slice(0, 48) || `qr-${rows.length + 1}`;
        rows.push({
            index: rows.length + 1,
            label,
            fileName: safeFileName,
            value,
        });
    }
    return rows;
}

export default function BulkQrWorkspace() {
    const { pick } = useLang();
    const [rawText, setRawText] = useState(SAMPLE_CSV);
    const [dotsColor, setDotsColor] = useState("#141413");
    const [bgColor, setBgColor] = useState("#FFFFFF");
    const [dotType, setDotType] = useState("rounded");
    const [format, setFormat] = useState("png");
    const [size, setSize] = useState(1024);

    const [isExporting, setIsExporting] = useState(false);
    const [progress, setProgress] = useState({ current: 0, total: 0 });
    const [statusMessage, setStatusMessage] = useState(null);
    const [error, setError] = useState(null);

    const rows = useMemo(() => parseBulkLines(rawText), [rawText]);
    const contrast = useMemo(() => getContrastRatio(dotsColor, bgColor), [dotsColor, bgColor]);

    const handleCsvUpload = async (file) => {
        if (!file) return;
        setError(null);
        if (file.size > 512 * 1024) {
            setError(pick("CSV file must be 512 KB or smaller.", "Ukuran file CSV maksimal 512 KB."));
            return;
        }
        try {
            const text = await file.text();
            setRawText(text);
        } catch {
            setError(pick("Could not read CSV file.", "Gagal membaca file CSV."));
        }
    };

    const handleExportZip = async () => {
        if (rows.length === 0) {
            setError(pick("Add at least one row before generating a ZIP.", "Tambahkan minimal satu baris sebelum membuat ZIP."));
            return;
        }
        setError(null);
        setStatusMessage(null);
        setIsExporting(true);
        setProgress({ current: 0, total: rows.length });

        try {
            const [{ default: QRCodeStyling }, { default: JSZip }] = await Promise.all([
                import("qr-code-styling"),
                import("jszip"),
            ]);

            const zip = new JSZip();
            const manifestLines = ["index,filename,label,value"];
            const usedNames = new Map();

            for (let i = 0; i < rows.length; i += 1) {
                const row = rows[i];
                const seenCount = usedNames.get(row.fileName) || 0;
                usedNames.set(row.fileName, seenCount + 1);
                const uniqueBase = seenCount > 0 ? `${row.fileName}-${seenCount + 1}` : row.fileName;
                const fullName = `${uniqueBase}.${format}`;

                const qr = new QRCodeStyling({
                    width: size,
                    height: size,
                    type: format === "svg" ? "svg" : "canvas",
                    data: row.value,
                    margin: Math.round(size * 0.04),
                    qrOptions: { errorCorrectionLevel: "M" },
                    dotsOptions: { color: dotsColor, type: dotType },
                    cornersSquareOptions: { color: dotsColor, type: "extra-rounded" },
                    cornersDotOptions: { color: dotsColor, type: "dot" },
                    backgroundOptions: { color: bgColor },
                });

                const blob = await qr.getRawData(format);
                if (blob) {
                    zip.file(fullName, blob);
                }

                const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
                manifestLines.push([row.index, fullName, row.label, row.value].map(esc).join(","));
                setProgress({ current: i + 1, total: rows.length });
            }

            zip.file("manifest.csv", manifestLines.join("\n"));
            const zipBlob = await zip.generateAsync({ type: "blob" });

            const url = URL.createObjectURL(zipBlob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = `qrquick-bulk-${rows.length}-codes.zip`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            URL.revokeObjectURL(url);

            setStatusMessage(
                pick(
                    `Downloaded ZIP containing ${rows.length} QR files + manifest.csv.`,
                    `Berhasil mengunduh ZIP berisi ${rows.length} file QR + manifest.csv.`,
                ),
            );
        } catch (err) {
            console.error("Bulk ZIP export error:", err);
            setError(pick("Failed to build ZIP archive. Try reducing batch size or resolution.", "Gagal membuat arsip ZIP."));
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Left Input + Parsed Preview */}
            <div className="space-y-6">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                {pick("1. Paste rows or upload CSV", "1. Tempel daftar atau unggah CSV")}
                            </h2>
                            <p className="text-xs text-[var(--ink-secondary)]">
                                {pick(
                                    "Format: label,url (or one URL/text per line). Up to 100 static QR codes per ZIP, processed 100% locally in your browser.",
                                    "Format: label,url (atau satu URL/teks per baris). Hingga 100 QR statis per ZIP, diproses 100% lokal di browser Anda.",
                                )}
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <label
                                htmlFor="bulk-csv-file"
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                <Upload className="h-4 w-4" aria-hidden="true" />
                                {pick("Upload CSV", "Unggah CSV")}
                                <input
                                    id="bulk-csv-file"
                                    type="file"
                                    accept=".csv,.txt,text/csv,text/plain"
                                    onChange={(e) => {
                                        handleCsvUpload(e.target.files?.[0]);
                                        e.target.value = "";
                                    }}
                                    className="sr-only"
                                />
                            </label>
                            <button
                                type="button"
                                onClick={() => setRawText("")}
                                aria-label="Clear rows"
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--status-danger)]"
                            >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    <div className="mt-4">
                        <label htmlFor="bulk-textarea" className="sr-only">
                            CSV or newline-separated QR values
                        </label>
                        <textarea
                            id="bulk-textarea"
                            rows={8}
                            className="qr-input font-mono text-xs leading-relaxed"
                            placeholder="table-01,https://example.com/menu?table=1"
                            value={rawText}
                            onChange={(e) => setRawText(e.target.value)}
                        />
                    </div>
                </div>

                {/* Live Parsed Table */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick(`Parsed Queue (${rows.length} / ${MAX_ROWS})`, `Antrean Terbaca (${rows.length} / ${MAX_ROWS})`)}
                        </h2>
                        <FileSpreadsheet className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                    </div>

                    {rows.length === 0 ? (
                        <p className="mt-4 text-sm text-[var(--ink-secondary)]">
                            {pick("No valid rows yet. Paste URLs or upload a CSV file above.", "Belum ada baris valid. Tempel URL atau unggah CSV di atas.")}
                        </p>
                    ) : (
                        <div className="mt-4 max-h-72 overflow-auto rounded-lg border border-[var(--border-hairline)]">
                            <table className="w-full text-left text-xs">
                                <thead className="sticky top-0 bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                                    <tr>
                                        <th className="px-3 py-2 font-mono">#</th>
                                        <th className="px-3 py-2">{pick("Output File", "Nama File")}</th>
                                        <th className="px-3 py-2">{pick("Encoded Data", "Data QR")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--border-hairline)]">
                                    {rows.map((row) => (
                                        <tr key={`${row.index}-${row.fileName}`}>
                                            <td className="px-3 py-2 font-mono tabular-nums text-[var(--ink-secondary)]">
                                                {row.index}
                                            </td>
                                            <td className="px-3 py-2 font-mono font-medium text-[var(--ink-primary)]">
                                                {row.fileName}.{format}
                                            </td>
                                            <td className="max-w-xs truncate px-3 py-2 font-mono text-[var(--ink-secondary)]">
                                                {row.value}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Right Style & Export Panel */}
            <aside className="proof-frame h-fit rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:sticky lg:top-20">
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    {pick("2. Shared Print Settings", "2. Pengaturan Cetak Bersama")}
                </h2>

                <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label htmlFor="bulk-fg" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Module Color", "Warna Modul")}
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    id="bulk-fg"
                                    type="color"
                                    value={dotsColor}
                                    onChange={(e) => setDotsColor(e.target.value)}
                                    className="h-11 w-11 shrink-0 rounded-lg border border-[var(--border-strong)] p-1"
                                />
                                <span className="font-mono text-xs text-[var(--ink-secondary)]">{dotsColor}</span>
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label htmlFor="bulk-bg" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Paper Background", "Latar Belakang")}
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    id="bulk-bg"
                                    type="color"
                                    value={bgColor}
                                    onChange={(e) => setBgColor(e.target.value)}
                                    className="h-11 w-11 shrink-0 rounded-lg border border-[var(--border-strong)] p-1"
                                />
                                <span className="font-mono text-xs text-[var(--ink-secondary)]">{bgColor}</span>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
                        <span className="font-medium text-[var(--ink-secondary)]">
                            {pick("Optical contrast:", "Kontras optik:")}{" "}
                        </span>
                        <span
                            className={`font-mono font-bold tabular-nums ${
                                contrast >= 4.5 ? "text-[var(--status-good)]" : "text-[var(--status-danger)]"
                            }`}
                        >
                            {contrast}:1
                        </span>
                    </div>

                    <div className="space-y-1">
                        <label htmlFor="bulk-dot-style" className="block text-xs font-medium text-[var(--ink-primary)]">
                            {pick("Module Shape", "Bentuk Modul")}
                        </label>
                        <select
                            id="bulk-dot-style"
                            className="qr-input text-sm"
                            value={dotType}
                            onChange={(e) => setDotType(e.target.value)}
                        >
                            <option value="square">Square (Classic Print)</option>
                            <option value="rounded">Rounded</option>
                            <option value="dots">Dots</option>
                            <option value="classy-rounded">Classy Rounded</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label htmlFor="bulk-format" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Format", "Format")}
                            </label>
                            <select
                                id="bulk-format"
                                className="qr-input text-sm"
                                value={format}
                                onChange={(e) => setFormat(e.target.value)}
                            >
                                <option value="png">PNG</option>
                                <option value="svg">SVG Vector</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label htmlFor="bulk-size" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Size", "Ukuran")}
                            </label>
                            <select
                                id="bulk-size"
                                className="qr-input text-sm"
                                value={size}
                                onChange={(e) => setSize(Number(e.target.value))}
                            >
                                <option value={512}>512px</option>
                                <option value={1024}>1024px</option>
                                <option value={2048}>2048px</option>
                            </select>
                        </div>
                    </div>

                    {error ? (
                        <div
                            role="alert"
                            className="rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]"
                        >
                            {error}
                        </div>
                    ) : null}

                    {statusMessage ? (
                        <div
                            role="status"
                            className="flex items-start gap-2 rounded-lg border border-[var(--status-good)] bg-[var(--status-good-bg)] px-3 py-2 text-xs font-medium text-[var(--status-good)]"
                        >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{statusMessage}</span>
                        </div>
                    ) : null}

                    <button
                        type="button"
                        disabled={isExporting || rows.length === 0}
                        onClick={handleExportZip}
                        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                    >
                        {isExporting ? (
                            <>
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                {pick(
                                    `Rendering ${progress.current}/${progress.total}...`,
                                    `Merender ${progress.current}/${progress.total}...`,
                                )}
                            </>
                        ) : (
                            <>
                                <Archive className="h-4 w-4" aria-hidden="true" />
                                {pick(`Download ZIP (${rows.length} QR)`, `Unduh ZIP (${rows.length} QR)`)}
                            </>
                        )}
                    </button>
                </div>
            </aside>
        </div>
    );
}
