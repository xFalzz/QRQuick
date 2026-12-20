"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    AlertTriangle,
    Archive,
    CheckCircle2,
    Cloud,
    FileSpreadsheet,
    Lock,
    RefreshCw,
    Trash2,
    Upload,
    WifiOff,
} from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { authClient } from "@/lib/auth-client";
import { getContrastRatio } from "@/lib/qr-scannability";
import { escapeCsvCell, safeReadJson, triggerBlobDownload } from "@/lib/utils";

const MAX_STATIC_ROWS = 100;
const MAX_DYNAMIC_ROWS = 50;

const SAMPLE_STATIC_CSV = `table-01,https://example.com/menu?table=1
table-02,https://example.com/menu?table=2
table-03,https://example.com/menu?table=3
table-04,https://example.com/menu?table=4
wifi-lobby,WIFI:T:WPA;S:HotelLobby;P:Welcome2026;;`;

const SAMPLE_DYNAMIC_CSV = `poster-lobby,https://example.com/launch?utm_source=poster,launch-lobby
flyer-cafe,https://example.com/launch?utm_source=flyer
table-tent-01,https://example.com/menu?table=1`;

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

function parseBulkLines(rawText, maxRows) {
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
        let customSlug = "";
        const firstCol = cols[0] || "";
        const isPayloadFirst = /^(https?:\/\/|WIFI:|mailto:|tel:|sms:|BEGIN:VCARD|BEGIN:VEVENT)/i.test(firstCol);

        if (cols.length >= 2 && firstCol && !isPayloadFirst) {
            label = firstCol;
            value = cols[1] || "";
            if (cols.length >= 3 && /^https?:\/\//i.test(value)) {
                customSlug = cols[2] || "";
            } else if (cols.length >= 3) {
                value = cols.slice(1).join(",").trim();
            }
        } else {
            label = `qr-${String(rows.length + 1).padStart(3, "0")}`;
            value = cols.length === 1 ? firstCol : cols.join(",").trim();
        }

        if (!value) continue;

        if (rows.length >= maxRows) {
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
            customSlug: customSlug || null,
        });
    }

    return { rows, truncatedCount };
}

export default function BulkQrWorkspace() {
    const { pick } = useLang();
    const { data: session } = authClient.useSession();
    const isSignedIn = Boolean(session?.user?.id);

    const [bulkMode, setBulkMode] = useState("static");
    const [rawText, setRawText] = useState(SAMPLE_STATIC_CSV);
    const [dotsColor, setDotsColor] = useState("#141413");
    const [bgColor, setBgColor] = useState("#FFFFFF");
    const [dotType, setDotType] = useState("rounded");
    const [format, setFormat] = useState("png");
    const [size, setSize] = useState(1024);

    // Optional workspace/folder binding for Dynamic Bulk mode
    const [workspaces, setWorkspaces] = useState([]);
    const [folders, setFolders] = useState([]);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
    const [selectedFolderId, setSelectedFolderId] = useState("");

    const [isExporting, setIsExporting] = useState(false);
    const [progress, setProgress] = useState({ current: 0, total: 0, phase: "" });
    const [statusMessage, setStatusMessage] = useState(null);
    const [failedRows, setFailedRows] = useState([]);
    const [error, setError] = useState(null);

    const maxRows = bulkMode === "dynamic" ? MAX_DYNAMIC_ROWS : MAX_STATIC_ROWS;
    const { rows, truncatedCount } = useMemo(() => parseBulkLines(rawText, maxRows), [rawText, maxRows]);
    const contrast = useMemo(() => getContrastRatio(dotsColor, bgColor), [dotsColor, bgColor]);

    useEffect(() => {
        if (!isSignedIn || bulkMode !== "dynamic") return;
        let active = true;
        fetch("/api/workspaces", { signal: AbortSignal.timeout(8_000) })
            .then((r) => safeReadJson(r))
            .then((data) => {
                if (active && Array.isArray(data?.workspaces)) {
                    setWorkspaces(data.workspaces.filter((w) => w.role === "ADMIN" || w.role === "EDITOR"));
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [isSignedIn, bulkMode]);

    useEffect(() => {
        if (!isSignedIn || bulkMode !== "dynamic") return;
        let active = true;
        const qs = selectedWorkspaceId ? `?workspaceId=${encodeURIComponent(selectedWorkspaceId)}` : "";
        fetch(`/api/folders${qs}`, { signal: AbortSignal.timeout(8_000) })
            .then((r) => safeReadJson(r))
            .then((data) => {
                if (active && Array.isArray(data?.folders)) {
                    setFolders(data.folders);
                    setSelectedFolderId("");
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [isSignedIn, bulkMode, selectedWorkspaceId]);

    const handleSwitchMode = (nextMode) => {
        if (nextMode === bulkMode) return;
        setBulkMode(nextMode);
        setError(null);
        setStatusMessage(null);
        setFailedRows([]);
        if (nextMode === "dynamic" && rawText === SAMPLE_STATIC_CSV) {
            setRawText(SAMPLE_DYNAMIC_CSV);
        } else if (nextMode === "static" && rawText === SAMPLE_DYNAMIC_CSV) {
            setRawText(SAMPLE_STATIC_CSV);
        }
    };

    const handleCsvUpload = async (file) => {
        if (!file) return;
        setError(null);
        setStatusMessage(null);
        setFailedRows([]);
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
        if (bulkMode === "dynamic" && !isSignedIn) {
            setError(
                pick(
                    "Sign in to a free QRQuick account to create trackable Bulk Dynamic QR links.",
                    "Masuk ke akun QRQuick gratis untuk membuat QR Massal Dinamis yang dapat dilacak.",
                ),
            );
            return;
        }

        setError(null);
        setStatusMessage(null);
        setFailedRows([]);
        setIsExporting(true);

        try {
            let renderQueue = rows.map((row) => ({
                index: row.index,
                fileName: row.fileName,
                label: row.label,
                encodedData: row.value,
                shortLink: "",
                shortUrl: "",
                destinationUrl: row.value,
            }));

            if (bulkMode === "dynamic") {
                setProgress({ current: 0, total: rows.length, phase: "api" });
                const res = await fetch("/api/links/bulk", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        items: rows.map((r) => ({
                            label: r.label,
                            longLink: r.value,
                            customSlug: r.customSlug || undefined,
                        })),
                        workspaceId: selectedWorkspaceId || null,
                        folderId: selectedFolderId || null,
                    }),
                    signal: AbortSignal.timeout(30_000),
                });

                const data = await safeReadJson(res);
                if (!res.ok || !Array.isArray(data?.created) || data.created.length === 0) {
                    setFailedRows(Array.isArray(data?.failed) ? data.failed : []);
                    setError(
                        data?.message ||
                            pick(
                                "No dynamic links could be created. Check that all rows contain valid safe URLs.",
                                "Tidak ada link dinamis yang berhasil dibuat. Pastikan semua baris berisi URL aman yang valid.",
                            ),
                    );
                    return;
                }

                if (Array.isArray(data.failed) && data.failed.length > 0) {
                    setFailedRows(data.failed);
                }

                const byIndex = new Map(rows.map((r) => [r.index, r]));
                renderQueue = data.created.map((item) => {
                    const source = byIndex.get(item.index);
                    return {
                        index: item.index,
                        fileName: source?.fileName || item.shortLink,
                        label: item.label,
                        encodedData: item.shortUrl,
                        shortLink: item.shortLink,
                        shortUrl: item.shortUrl,
                        destinationUrl: item.longLink,
                    };
                });
            }

            setProgress({ current: 0, total: renderQueue.length, phase: "render" });

            const [{ default: QRCodeStyling }, { default: JSZip }] = await Promise.all([
                import("qr-code-styling"),
                import("jszip"),
            ]);

            const zip = new JSZip();
            const manifestLines =
                bulkMode === "dynamic"
                    ? ["index,filename,label,short_code,short_url,destination_url"]
                    : ["index,filename,label,value"];

            for (let i = 0; i < renderQueue.length; i += 1) {
                const item = renderQueue[i];
                const fullName = `${item.fileName}.${format}`;

                const qr = new QRCodeStyling({
                    width: size,
                    height: size,
                    type: format === "svg" ? "svg" : "canvas",
                    data: item.encodedData,
                    margin: Math.round(size * 0.04),
                    qrOptions: { errorCorrectionLevel: "M" },
                    dotsOptions: { color: dotsColor, type: dotType },
                    cornersSquareOptions: { color: dotsColor, type: "extra-rounded" },
                    cornersDotOptions: { color: dotsColor, type: "dot" },
                    backgroundOptions: { color: bgColor },
                    imageOptions: { saveAsBlob: false },
                });

                const blob = await qr.getRawData(format);
                if (blob) {
                    zip.file(fullName, blob);
                }

                if (bulkMode === "dynamic") {
                    manifestLines.push(
                        [item.index, fullName, item.label, item.shortLink, item.shortUrl, item.destinationUrl]
                            .map(escapeCsvCell)
                            .join(","),
                    );
                } else {
                    manifestLines.push([item.index, fullName, item.label, item.encodedData].map(escapeCsvCell).join(","));
                }
                setProgress({ current: i + 1, total: renderQueue.length, phase: "render" });
            }

            zip.file("manifest.csv", manifestLines.join("\n"));
            const zipBlob = await zip.generateAsync({ type: "blob" });

            triggerBlobDownload(
                zipBlob,
                `qrquick-bulk-${bulkMode}-${renderQueue.length}-codes.zip`,
            );

            setStatusMessage(
                bulkMode === "dynamic"
                    ? pick(
                          `Created ${renderQueue.length} trackable dynamic links in your Dashboard and downloaded the ZIP + manifest.csv.`,
                          `Berhasil membuat ${renderQueue.length} link dinamis terlacak di Dashboard dan mengunduh ZIP + manifest.csv.`,
                      )
                    : pick(
                          `Downloaded ZIP containing ${renderQueue.length} static QR files + manifest.csv.`,
                          `Berhasil mengunduh ZIP berisi ${renderQueue.length} file QR statis + manifest.csv.`,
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
                {/* Mode Toggle: Static Offline vs Dynamic Trackable */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                        {pick("Bulk Encoding Mode", "Mode Pembuatan Massal")}
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <button
                            type="button"
                            onClick={() => handleSwitchMode("static")}
                            className={`flex min-h-14 flex-col items-start justify-center rounded-xl border p-3.5 text-left transition-colors ${
                                bulkMode === "static"
                                    ? "border-[var(--brand-solid)] bg-[var(--brand-tint)]"
                                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]"
                            }`}
                        >
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
                                <WifiOff className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
                                {pick("Static Offline Bulk (100 rows)", "Massal Statis Offline (100 baris)")}
                            </span>
                            <span className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                                {pick("100% in-browser, permanent QR payloads, no sign-in needed.", "100% di browser, QR permanen, tanpa perlu login.")}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => handleSwitchMode("dynamic")}
                            className={`flex min-h-14 flex-col items-start justify-center rounded-xl border p-3.5 text-left transition-colors ${
                                bulkMode === "dynamic"
                                    ? "border-[var(--brand-solid)] bg-[var(--brand-tint)]"
                                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]"
                            }`}
                        >
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
                                <Cloud className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
                                {pick("Dynamic Trackable Bulk (50 rows)", "Massal Dinamis Terlacak (50 baris)")}
                            </span>
                            <span className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                                {pick("Creates real editable short links + live scan analytics in Cloud Dashboard.", "Membuat short link yang bisa diedit + analitik scan langsung di Dashboard.")}
                            </span>
                        </button>
                    </div>

                    {bulkMode === "dynamic" ? (
                        isSignedIn ? (
                            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
                                <div className="space-y-1">
                                    <label htmlFor="bulk-workspace" className="block text-xs font-medium text-[var(--ink-primary)]">
                                        {pick("Save into Workspace (optional)", "Simpan ke Workspace (opsional)")}
                                    </label>
                                    <select
                                        id="bulk-workspace"
                                        className="qr-input text-xs"
                                        value={selectedWorkspaceId}
                                        onChange={(e) => setSelectedWorkspaceId(e.target.value)}
                                    >
                                        <option value="">{pick("Personal Account", "Akun Pribadi")}</option>
                                        {workspaces.map((ws) => (
                                            <option key={ws.id} value={ws.id}>
                                                {ws.name} ({ws.role})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label htmlFor="bulk-folder" className="block text-xs font-medium text-[var(--ink-primary)]">
                                        {pick("Campaign Folder (optional)", "Folder Kampanye (opsional)")}
                                    </label>
                                    <select
                                        id="bulk-folder"
                                        className="qr-input text-xs"
                                        value={selectedFolderId}
                                        onChange={(e) => setSelectedFolderId(e.target.value)}
                                    >
                                        <option value="">{pick("No folder", "Tanpa folder")}</option>
                                        {folders.map((folder) => (
                                            <option key={folder.id} value={folder.id}>
                                                {folder.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        ) : (
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
                                <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                                    <Lock className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                                    <span>
                                        {pick(
                                            "Sign in to a free QRQuick account to batch-create trackable dynamic short links.",
                                            "Masuk ke akun QRQuick gratis untuk membuat batch short link dinamis terlacak.",
                                        )}
                                    </span>
                                </div>
                                <Link
                                    href="/login?next=/bulk"
                                    className="inline-flex min-h-10 items-center rounded-lg bg-[var(--brand-solid)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                >
                                    {pick("Sign In", "Masuk")}
                                </Link>
                            </div>
                        )
                    ) : null}
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                {pick("1. Paste rows or upload CSV", "1. Tempel daftar atau unggah CSV")}
                            </h2>
                            <p className="text-xs text-[var(--ink-secondary)]">
                                {bulkMode === "dynamic"
                                    ? pick(
                                          "Format: label,https://destination-url,optional-custom-slug (one per line, up to 50 rows). Every URL is screened by anti-phishing checks.",
                                          "Format: label,https://url-tujuan,alias-kustom-opsional (satu per baris, maks 50 baris). Setiap URL diperiksa sistem anti-phishing.",
                                      )
                                    : pick(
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
                            placeholder={
                                bulkMode === "dynamic"
                                    ? "poster-lobby,https://example.com/promo,promo-lobby"
                                    : "table-01,https://example.com/menu?table=1"
                            }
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
                                    `${truncatedCount} extra row(s) exceed the ${maxRows}-row batch limit and were omitted.`,
                                    `${truncatedCount} baris tambahan melebihi batas ${maxRows} baris per batch dan dilewati.`,
                                )}
                            </span>
                        </div>
                    ) : null}

                    {failedRows.length > 0 ? (
                        <div
                            role="alert"
                            className="mt-3 space-y-1 rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]"
                        >
                            <p className="font-bold">
                                {pick(`${failedRows.length} row(s) skipped:`, `${failedRows.length} baris dilewati:`)}
                            </p>
                            <ul className="list-disc space-y-0.5 pl-4">
                                {failedRows.slice(0, 8).map((f) => (
                                    <li key={`${f.index}-${f.label}`}>
                                        Row #{f.index} ({f.label}): {f.error}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                </div>

                {/* Live Parsed Table */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick(`Parsed Queue (${rows.length} / ${maxRows})`, `Antrean Terbaca (${rows.length} / ${maxRows})`)}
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
                                        <th className="px-3 py-2">{pick("Destination / Data", "Tujuan / Data")}</th>
                                        {bulkMode === "dynamic" ? (
                                            <th className="px-3 py-2">{pick("Alias", "Alias")}</th>
                                        ) : null}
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
                                            {bulkMode === "dynamic" ? (
                                                <td className="px-3 py-2 font-mono text-[var(--brand-accent)]">
                                                    {row.customSlug ? `/${row.customSlug}` : pick("auto", "otomatis")}
                                                </td>
                                            ) : null}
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
                            disabled={isExporting || rows.length === 0 || (bulkMode === "dynamic" && !isSignedIn)}
                            onClick={handleExportZip}
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                        >
                            {isExporting ? (
                                <>
                                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                    {progress.phase === "api"
                                        ? pick("Creating dynamic short links...", "Membuat short link dinamis...")
                                        : pick(
                                              `Rendering ${progress.current}/${progress.total}...`,
                                              `Merender ${progress.current}/${progress.total}...`,
                                          )}
                                </>
                            ) : (
                                <>
                                    <Archive className="h-4 w-4" aria-hidden="true" />
                                    {bulkMode === "dynamic"
                                        ? pick(`Create ${rows.length} Dynamic Links & ZIP`, `Buat ${rows.length} Link Dinamis & ZIP`)
                                        : pick(`Download ZIP (${rows.length} QR)`, `Unduh ZIP (${rows.length} QR)`)}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </aside>
        </div>
    );
}
