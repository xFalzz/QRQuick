"use client";

import { useState } from "react";
import { CheckCircle2, Flag, RefreshCw } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

export default function ReportAbuseView() {
    const { pick } = useLang();
    const [shortLink, setShortLink] = useState("");
    const [targetUrl, setTargetUrl] = useState("");
    const [reason, setReason] = useState("phishing");
    const [details, setDetails] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [submittedId, setSubmittedId] = useState(null);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError(null);
        if (!targetUrl.trim()) {
            setError(pick("Please paste the suspicious short link or URL.", "Harap tempel short link atau URL yang mencurigakan."));
            return;
        }
        setSubmitting(true);
        try {
            const res = await fetch("/api/report", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    shortLink: shortLink.trim() || undefined,
                    targetUrl: targetUrl.trim(),
                    reason,
                    details: details.trim() || undefined,
                }),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                setError(data?.message || pick("Could not submit report.", "Gagal mengirim laporan."));
                return;
            }
            setSubmittedId(data?.reportId || "OK");
            setShortLink("");
            setTargetUrl("");
            setDetails("");
        } catch {
            setError(pick("Network error while submitting report.", "Terjadi kesalahan jaringan saat mengirim laporan."));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6">
            <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--status-danger)]">
                {pick("Trust & Safety", "Kepercayaan & Keamanan")}
            </span>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                {pick("Report a Suspicious Link", "Laporkan Link Mencurigakan")}
            </h1>
            <p className="mt-2 text-base text-[var(--ink-secondary)]">
                {pick(
                    "Help keep QRQuick safe from phishing, malware, and spam. Reports are logged directly to our moderation database for review.",
                    "Bantu jaga QRQuick tetap aman dari phishing, malware, dan spam. Laporan tercatat langsung ke database moderasi kami untuk ditinjau.",
                )}
            </p>

            {submittedId ? (
                <div
                    role="status"
                    className="mt-6 rounded-xl border border-[var(--status-good)] bg-[var(--status-good-bg)] p-5"
                >
                    <div className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                        <div>
                            <h2 className="text-sm font-bold text-[var(--status-good)]">
                                {pick("Report received", "Laporan berhasil diterima")}
                            </h2>
                            <p className="mt-1 text-xs text-[var(--ink-primary)]">
                                {pick(
                                    `Thank you. Reference ID: ${submittedId}. Our team will review and disable abusive links.`,
                                    `Terima kasih. ID Referensi: ${submittedId}. Tim kami akan meninjau dan menonaktifkan link yang melanggar.`,
                                )}
                            </p>
                        </div>
                    </div>
                </div>
            ) : null}

            <form
                onSubmit={handleSubmit}
                noValidate
                className="mt-6 space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
            >
                <div className="space-y-1.5">
                    <label htmlFor="report-url" className="block text-sm font-medium text-[var(--ink-primary)]">
                        {pick("Suspicious QRQuick link or destination URL", "Link QRQuick atau URL tujuan yang mencurigakan")} *
                    </label>
                    <input
                        id="report-url"
                        type="text"
                        required
                        className="qr-input"
                        placeholder="https://qrquicks.vercel.app/abc12345"
                        value={targetUrl}
                        onChange={(e) => setTargetUrl(e.target.value)}
                    />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <label htmlFor="report-code" className="block text-sm font-medium text-[var(--ink-primary)]">
                            {pick("Short code (optional)", "Kode pendek (opsional)")}
                        </label>
                        <input
                            id="report-code"
                            type="text"
                            className="qr-input font-mono text-sm"
                            placeholder="abc12345"
                            value={shortLink}
                            onChange={(e) => setShortLink(e.target.value)}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label htmlFor="report-reason" className="block text-sm font-medium text-[var(--ink-primary)]">
                            {pick("Category", "Kategori")}
                        </label>
                        <select
                            id="report-reason"
                            className="qr-input"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        >
                            <option value="phishing">{pick("Phishing / Scam", "Phishing / Penipuan")}</option>
                            <option value="malware">{pick("Malware / Harmful Download", "Malware / Unduhan Berbahaya")}</option>
                            <option value="impersonation">
                                {pick("Brand or Bank Impersonation", "Peniruan Merek atau Bank")}
                            </option>
                            <option value="spam">Spam</option>
                            <option value="other">{pick("Other", "Lainnya")}</option>
                        </select>
                    </div>
                </div>

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <label htmlFor="report-details" className="block text-sm font-medium text-[var(--ink-primary)]">
                            {pick("Additional context (optional)", "Keterangan tambahan (opsional)")}
                        </label>
                        <span className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                            {details.length}/1000
                        </span>
                    </div>
                    <textarea
                        id="report-details"
                        rows={4}
                        maxLength={1000}
                        className="qr-input resize-y"
                        placeholder={pick(
                            "Where did you see this QR code or link, and what does it redirect to?",
                            "Di mana Anda menemukan QR code atau link ini, dan mengarah ke halaman apa?",
                        )}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                    />
                </div>

                {error ? (
                    <div
                        role="alert"
                        className="rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger)]"
                    >
                        {error}
                    </div>
                ) : null}

                <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--status-danger-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--status-danger-solid-hover)] disabled:opacity-50"
                >
                    {submitting ? (
                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <Flag className="h-4 w-4" aria-hidden="true" />
                    )}
                    {submitting ? pick("Submitting...", "Mengirim...") : pick("Submit Abuse Report", "Kirim Laporan Penyalahgunaan")}
                </button>
            </form>
        </div>
    );
}
