"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Archive, CheckCircle2, FileSpreadsheet, RefreshCw, Trash2, Upload } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { getContrastRatio } from "@/lib/qr-scannability";
import { escapeCsvCell, triggerBlobDownload } from "@/lib/utils";

const MAX_ROWS = 100;

const SAMPLE_CSV = `table-01,https://example.com/menu?table=1
table-02,https://example.com/menu?table=2
table-03,https://example.com/menu?table=3
table-04,https://example.com/menu?table=4
wifi-lobby,WIFI:T:WPA;S:HotelLobby;P:Welcome2026;;`;

function parseCsvLine(line) {
    const fields = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (inQuotes) {
            if (ch === '"') {
                if (line[i + 1] === '"') {
                    current += '"';
                    i += 1;
                } else {
                    inQuotes = false;
                }
            } else {
                current += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ",") {
            fields.push(current.trim());
            current = "";
        } else {
            current += ch;
        }
    }

    fields.push(current.trim());
    return fields;
}

function parseBulkLines(rawText) {
    const cleaned = String(rawText || "").replace(/^\uFEFF/, "");
    const lines = cleaned
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    const rows = [];
    const usedNames = new Map();
    let truncatedCount = 0;

    for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const cols = parseCsvLine(line);

        // Skip common CSV header row after unquoting
        if (
            i === 0 &&
            cols.length >= 2 &&
            /^(label|name|filename|title)$/i.test(cols[0]) &&
            /^(url|value|data|content|link|payload)$/i.test(cols[1])
        ) {
            continue;
        }

        let label = "";
        let value = "";
        const firstCol = cols[0] || "";
        const isPayloadFirst = /^(https?:\/\/|WIFI:|mailto:|tel:|sms:|BEGIN:VCARD|BEGIN:VEVENT)/i.test(firstCol);

        if (cols.length >= 2 && firstCol && !isPayloadFirst) {
            label = firstCol;
            value = cols.slice(1).join(",").trim();
        } else {
            label = `qr-${String(rows.length + 1).padStart(3, "0")}`;
            value = cols.length === 1 ? firstCol : cols.join(",").trim();
        }

        if (!value) continue;

        if (rows.length >= MAX_ROWS) {
            truncatedCount += 1;
            continue;
        }

        const baseName =
            label
                .toLowerCase()
                .replace(/[^a-z0-9-_]+/g, "-")
                .replace(/^-+|-+$/g, "")
                .slice(0, 44) || `qr-${String(rows.length + 1).padStart(3, "0")}`;

        const seenCount = usedNames.get(baseName) || 0;
        usedNames.set(baseName, seenCount + 1);
        const uniqueFileName = seenCount > 0 ? `${baseName}-${seenCount + 1}` : baseName;

        rows.push({
            index: rows.length + 1,
            label,
            fileName: uniqueFileName,
            value,
        });
    }

    return { rows, truncatedCount };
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

    const { rows, truncatedCount } = useMemo(() => parseBulkLines(rawText), [rawText]);
    const contrast = useMemo(() => getContrastRatio(dotsColor, bgColor), [dotsColor, bgColor]);

    const handleCsvUpload = async (file) => {
        if (!file) return;
        setError(null);
        setStatusMessage(null);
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

            for (let i = 0; i < rows.length; i += 1) {
                const row = rows[i];
                const fullName = `${row.fileName}.${format}`;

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

                manifestLines.push([row.index, fullName, row.label, row.value].map(escapeCsvCell).join(","));
                setProgress({ current: i + 1, total: rows.length });
            }

            zip.file("manifest.csv", manifestLines.join("\n"));
            const zipBlob = await zip.generateAsync({ type: "blob" });

            triggerBlobDownload(zipBlob, `qrquick-bulk-${rows.length}-codes.zip`);

            setStatusMessage(
                pick(
                    `Downloaded ZIP containing ${rows.length} QR files + manifest.csv.`,
                    `Berhasil mengunduh ZIP berisi ${rows.length} file QR + manifest.csv.`,
                ),
            );
        } catch (err) {
            console.error("Bulk ZIP export error:", err);
            setError(
                pick(
                    "Failed to build ZIP archive. Try reducing batch size or resolution.",
                    "Gagal membuat arsip ZIP. Coba kurangi jumlah baris atau resolusi.",
                ),
            );
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Left Input + Parsed Preview */}
            <div className="min-w-0 space-y-5 sm:space-y-6">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                {pick("1. Paste rows or upload CSV", "1. Tempel daftar atau unggah CSV")}
                            </h2>
                            <p className="text-xs text-[var(--ink-secondary)]">
                                {pick(
                                    "Format: label,url (supports quoted CSV values, or one URL/text per line). Up to 100 static QR codes per ZIP, processed 100% locally in your browser.",
                                    "Format: label,url (mendukung nilai CSV bertanda kutip, atau satu URL/teks per baris). Hingga 100 QR statis per ZIP, diproses 100% lokal di browser Anda.",
                                )}
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <label
                                htmlFor="bulk-csv-file"
                                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] focus-within:ring-2 focus-within:ring-[var(--brand-accent)] focus-within:ring-offset-2"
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
                                aria-label={pick("Clear all rows", "Bersihkan semua baris")}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--status-danger)]"
                            >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    <div className="mt-4">
                        <label htmlFor="bulk-textarea" className="sr-only">
                            {pick("CSV or newline-separated QR values", "Daftar CSV atau baris data QR")}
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

                    {truncatedCount > 0 ? (
                        <div
                            role="status"
                            className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--status-warn)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs font-medium text-[var(--status-warn)]"
                        >
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                                {pick(
                                    `${truncatedCount} extra row(s) exceed the ${MAX_ROWS}-row browser ZIP limit and were omitted. Split larger batches into separate exports.`,
                                    `${truncatedCount} baris tambahan melebihi batas ${MAX_ROWS} baris per ZIP browser dan dilewati. Pisahkan batch besar menjadi beberapa ekspor.`,
                                )}
                            </span>
                        </div>
                    ) : null}
                </div>

                {/* Live Parsed Table */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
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
                                            <td className="max-w-[150px] truncate px-3 py-2 font-mono text-[var(--ink-secondary)] sm:max-w-xs">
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
            <aside className="proof-frame self-start h-fit rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs lg:sticky lg:top-20">
                <div className="proof-scroll lg:max-h-[calc(100dvh-6.25rem)] lg:overflow-y-auto lg:pr-0.5">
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
                            <option value="square">{pick("Square (Classic Print)", "Kotak (Cetak Klasik)")}</option>
                            <option value="rounded">{pick("Rounded", "Membulat")}</option>
                            <option value="dots">{pick("Dots", "Titik")}</option>
                            <option value="classy-rounded">{pick("Classy Rounded", "Klasik Membulat")}</option>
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
                                <option value="svg">{pick("SVG Vector", "Vektor SVG")}</option>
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
                </div>
            </aside>
        </div>
    );
}
