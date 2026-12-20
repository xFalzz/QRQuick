"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    AlertTriangle,
    ArrowLeft,
    Ban,
    CheckCircle2,
    ExternalLink,
    History,
    RefreshCw,
    RotateCcw,
    ShieldAlert,
    XCircle,
} from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

export default function ModerationClient({ adminEmail }) {
    const { lang, pick } = useLang();
    const [statusFilter, setStatusFilter] = useState("open");
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState("");
    const [error, setError] = useState(null);
    const [counts, setCounts] = useState({ open: 0, resolved: 0, dismissed: 0, total: 0 });
    const [reports, setReports] = useState([]);
    const [auditLogs, setAuditLogs] = useState([]);
    const [noteById, setNoteById] = useState({});
    const [feedback, setFeedback] = useState(null);

    const loadQueue = useCallback(
        async (filter = statusFilter) => {
            setLoading(true);
            setError(null);
            try {
                const res = await fetch(`/api/admin/reports?status=${encodeURIComponent(filter)}`, {
                    signal: AbortSignal.timeout(10_000),
                });
                const data = await safeReadJson(res);
                if (!res.ok) {
                    setError(data?.message || pick("Could not load moderation queue.", "Gagal memuat antrean moderasi."));
                    return;
                }
                setCounts(data.counts || { open: 0, resolved: 0, dismissed: 0, total: 0 });
                setReports(data.reports || []);
                setAuditLogs(data.auditLogs || []);
            } catch {
                setError(pick("Network error loading moderation queue.", "Kesalahan jaringan saat memuat moderasi."));
            } finally {
                setLoading(false);
            }
        },
        [pick, statusFilter],
    );

    useEffect(() => {
        let active = true;
        fetch(`/api/admin/reports?status=${encodeURIComponent(statusFilter)}`, {
            signal: AbortSignal.timeout(10_000),
        })
            .then(async (res) => {
                const data = await safeReadJson(res);
                if (!active) return;
                if (!res.ok) {
                    setError(data?.message || pick("Could not load moderation queue.", "Gagal memuat antrean moderasi."));
                    setLoading(false);
                    return;
                }
                setError(null);
                setCounts(data.counts || { open: 0, resolved: 0, dismissed: 0, total: 0 });
                setReports(data.reports || []);
                setAuditLogs(data.auditLogs || []);
                setLoading(false);
            })
            .catch(() => {
                if (!active) return;
                setError(pick("Network error loading moderation queue.", "Kesalahan jaringan saat memuat moderasi."));
                setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [pick, statusFilter]);

    const handleAction = async (reportId, action) => {
        setBusyId(reportId);
        setFeedback(null);
        try {
            const res = await fetch(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action,
                    resolutionNote: noteById[reportId]?.trim() || undefined,
                }),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                setFeedback({
                    type: "error",
                    text: data?.message || pick("Moderation action failed.", "Tindakan moderasi gagal."),
                });
                return;
            }
            setFeedback({
                type: "success",
                text: pick(`Action "${action}" recorded in audit log.`, `Tindakan "${action}" berhasil dicatat di log audit.`),
            });
            await loadQueue(statusFilter);
        } catch {
            setFeedback({
                type: "error",
                text: pick("Network error submitting moderation action.", "Kesalahan jaringan saat mengirim tindakan moderasi."),
            });
        } finally {
            setBusyId("");
        }
    };

    return (
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        {pick("Back to Dashboard", "Kembali ke Dashboard")}
                    </Link>
                    <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                        {pick("Trust & Abuse Moderation Console", "Konsol Moderasi Keamanan & Laporan")}
                    </h1>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        {pick(`Signed in as moderator: ${adminEmail}`, `Masuk sebagai moderator: ${adminEmail}`)}
                    </p>
                </div>

                <button
                    type="button"
                    disabled={loading}
                    onClick={() => loadQueue(statusFilter)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                >
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
                    {pick("Refresh Queue", "Segarkan Antrean")}
                </button>
            </div>

            {/* KPI Summary */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Open Reports", "Laporan Terbuka")}</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--status-danger)]">{counts.open}</p>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Resolved", "Diselesaikan")}</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--status-good)]">{counts.resolved}</p>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Dismissed", "Ditolak")}</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--ink-primary)]">{counts.dismissed}</p>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Total Reports", "Total Laporan")}</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--brand-accent)]">{counts.total}</p>
                </div>
            </div>

            {/* Filter pills */}
            <div className="mt-6 flex flex-wrap gap-2">
                {["open", "resolved", "dismissed", "all"].map((st) => (
                    <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`inline-flex min-h-10 items-center rounded-lg border px-3.5 text-xs font-semibold capitalize transition-colors ${
                            statusFilter === st
                                ? "border-[var(--brand-solid)] bg-[var(--brand-solid)] text-white"
                                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                    >
                        {st}
                    </button>
                ))}
            </div>

            {feedback ? (
                <div
                    role={feedback.type === "error" ? "alert" : "status"}
                    className={`mt-4 rounded-xl border px-4 py-3 text-sm font-medium ${
                        feedback.type === "error"
                            ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                            : "border-[var(--status-good)] bg-[var(--status-good-bg)] text-[var(--status-good)]"
                    }`}
                >
                    {feedback.text}
                </div>
            ) : null}

            {error ? (
                <div
                    role="alert"
                    className="mt-4 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
                >
                    {error}
                </div>
            ) : null}

            {/* Reports List */}
            <div className="mt-6 space-y-4">
                {loading ? (
                    <div className="space-y-3">
                        {[1, 2].map((n) => (
                            <div
                                key={n}
                                className="h-28 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                            />
                        ))}
                    </div>
                ) : reports.length === 0 ? (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--status-good)]" aria-hidden="true" />
                        <p className="mt-3 text-base font-bold text-[var(--ink-primary)]">
                            {pick("Moderation queue is clear", "Antrean moderasi bersih")}
                        </p>
                        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                            {pick("No abuse reports match this filter right now.", "Tidak ada laporan yang cocok dengan filter ini.")}
                        </p>
                    </div>
                ) : (
                    reports.map((report) => (
                        <article
                            key={report.id}
                            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded bg-[var(--status-danger-bg)] px-2 py-0.5 font-mono text-xs font-bold uppercase text-[var(--status-danger)]">
                                            {report.reason}
                                        </span>
                                        <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ink-primary)]">
                                            {report.status}
                                        </span>
                                        {report.resolvedSlug ? (
                                            <span className="rounded bg-[var(--brand-tint)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--brand-accent)]">
                                                /{report.resolvedSlug}
                                            </span>
                                        ) : null}
                                        <span className="font-mono text-xs text-[var(--ink-secondary)]">
                                            {new Date(report.createdAt).toLocaleString(lang === "id" ? "id-ID" : "en-US")}
                                        </span>
                                    </div>
                                    <p className="break-all font-mono text-xs text-[var(--ink-primary)]">{report.targetUrl}</p>
                                    {report.details ? (
                                        <p className="text-sm text-[var(--ink-secondary)]">{report.details}</p>
                                    ) : null}
                                    {report.matchedLink ? (
                                        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
                                            <AlertTriangle className="h-3.5 w-3.5 text-[var(--status-warn)]" aria-hidden="true" />
                                            <span className="font-semibold text-[var(--ink-primary)]">
                                                {pick("Matched DB Link:", "Link DB Cocok:")}
                                            </span>
                                            <span className="truncate font-mono text-[var(--ink-secondary)]">
                                                {report.matchedLink.longLink}
                                            </span>
                                            <span
                                                className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                                                    report.matchedLink.isActive
                                                        ? "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                                        : "bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                                                }`}
                                            >
                                                {report.matchedLink.isActive ? "ACTIVE" : "SUSPENDED"}
                                            </span>
                                            <Link
                                                href={`/track?code=${encodeURIComponent(report.matchedLink.shortLink)}`}
                                                className="inline-flex items-center gap-1 font-semibold text-[var(--brand-accent)] hover:underline"
                                            >
                                                {pick("Inspect", "Periksa")}
                                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                            </Link>
                                        </div>
                                    ) : null}
                                    {report.resolutionNote ? (
                                        <p className="text-xs text-[var(--ink-secondary)]">
                                            <strong>{pick("Moderator note:", "Catatan moderator:")}</strong> {report.resolutionNote}
                                        </p>
                                    ) : null}
                                </div>
                            </div>

                            <div className="mt-4 flex flex-col gap-2.5 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center">
                                <input
                                    type="text"
                                    maxLength={500}
                                    className="qr-input flex-1 text-xs"
                                    placeholder={pick("Optional moderator resolution note...", "Catatan resolusi moderator (opsional)...")}
                                    value={noteById[report.id] || ""}
                                    onChange={(e) => setNoteById((prev) => ({ ...prev, [report.id]: e.target.value }))}
                                />
                                <div className="flex flex-wrap gap-2">
                                    {report.matchedLink?.isActive ? (
                                        <button
                                            type="button"
                                            disabled={busyId === report.id}
                                            onClick={() => handleAction(report.id, "suspend_link")}
                                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--status-danger-solid)] px-3 text-xs font-semibold text-white hover:bg-[var(--status-danger-solid-hover)] disabled:opacity-50"
                                        >
                                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                                            {pick("Suspend Link", "Bekukan Link")}
                                        </button>
                                    ) : report.matchedLink ? (
                                        <button
                                            type="button"
                                            disabled={busyId === report.id}
                                            onClick={() => handleAction(report.id, "restore_link")}
                                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--status-good)] px-3 text-xs font-semibold text-[var(--status-good)] hover:bg-[var(--status-good-bg)] disabled:opacity-50"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                            {pick("Restore Link", "Pulihkan Link")}
                                        </button>
                                    ) : null}

                                    <button
                                        type="button"
                                        disabled={busyId === report.id}
                                        onClick={() => handleAction(report.id, "resolve")}
                                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                                    >
                                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                                        {pick("Resolve", "Selesaikan")}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busyId === report.id}
                                        onClick={() => handleAction(report.id, "dismiss")}
                                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                                    >
                                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                        {pick("Dismiss", "Abaikan")}
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))
                )}
            </div>

            {/* Recent Audit Logs */}
            <section className="mt-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center gap-2">
                    <History className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("Recent Security Audit Trail", "Jejak Audit Keamanan Terbaru")}
                    </h2>
                </div>
                {auditLogs.length === 0 ? (
                    <p className="mt-3 text-xs text-[var(--ink-secondary)]">
                        {pick("No moderation actions logged yet.", "Belum ada tindakan moderasi yang tercatat.")}
                    </p>
                ) : (
                    <div className="mt-3 divide-y divide-[var(--border-hairline)] text-xs">
                        {auditLogs.map((log) => (
                            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono font-semibold text-[var(--ink-primary)]">
                                        {log.action}
                                    </span>
                                    <span className="font-mono text-[var(--brand-accent)]">
                                        {log.targetType}:{log.targetId}
                                    </span>
                                    <span className="text-[var(--ink-secondary)]">
                                        {log.actor?.email || "system"}
                                    </span>
                                </div>
                                <span className="font-mono text-[var(--ink-secondary)]">
                                    {new Date(log.createdAt).toLocaleString(lang === "id" ? "id-ID" : "en-US")}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
