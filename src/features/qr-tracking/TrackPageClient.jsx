"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import TrackingPanel from "./TrackingPanel";
import LocalHistoryPanel from "@/features/qr-studio/LocalHistoryPanel";
import { loadHistory, removeHistoryEntry, subscribeHistory } from "@/features/qr-studio/history-store";
import { useLang } from "@/components/LanguageProvider";

const EMPTY_HISTORY = [];

export default function TrackPageClient({ initialCode = "" }) {
    const router = useRouter();
    const { pick } = useLang();
    const history = useSyncExternalStore(subscribeHistory, loadHistory, () => EMPTY_HISTORY);
    const [activeCode, setActiveCode] = useState(initialCode);
    const [toast, setToast] = useState(null);

    const notify = useCallback((type, message) => {
        setToast({ type, message, id: Date.now() });
    }, []);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    const handleRestoreToStudio = (item) => {
        try {
            sessionStorage.setItem(
                "qrquick_studio_handoff",
                JSON.stringify({
                    qrType: item.qrType || "url",
                    qrMode: item.mode || "static",
                    formSection: item.qrType === "text" ? "text" : "url",
                    formPatch: { value: item.longLink || item.encodedValue || "" },
                    designPatch: item.design || undefined,
                }),
            );
        } catch {
            // ignore storage errors
        }
        router.push("/studio");
    };

    return (
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6">
            {toast ? (
                <div
                    role={toast.type === "error" ? "alert" : "status"}
                    aria-live="polite"
                    className={`fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
                        toast.type === "error"
                            ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                            : "border-[var(--status-good)] bg-[var(--status-good-bg)] text-[var(--status-good)]"
                    }`}
                >
                    <span className="flex-1">{toast.message}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        aria-label="Dismiss notification"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-black/10"
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            ) : null}

            <div className="mb-8">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    {pick("Live Analytics & Scanner", "Analitik Langsung & Pemindai")}
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    {pick("Track Scans, Scan Codes & Manage Links", "Lacak Scan, Pindai QR & Kelola Link")}
                </h1>
                <p className="mt-1.5 max-w-2xl text-base text-[var(--ink-secondary)]">
                    {pick(
                        "Inspect 14-day click graphs, device and country breakdowns, export CSV reports, or scan any QR code privately from your camera or gallery.",
                        "Pantau grafik klik 14 hari, rincian perangkat dan negara, ekspor laporan CSV, atau pindai QR code secara privat dari kamera maupun galeri.",
                    )}
                </p>
            </div>

            <TrackingPanel key={activeCode || "manual"} initialCode={activeCode} onNotify={notify} />

            <section className="mt-12">
                <h2 className="mb-4 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    {pick(`Your Browser Link History (${history.length})`, `Riwayat Link di Browser Ini (${history.length})`)}
                </h2>
                <LocalHistoryPanel
                    items={history}
                    onRestore={handleRestoreToStudio}
                    onInspect={(code) => {
                        setActiveCode(code);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    onRemove={(id) => {
                        removeHistoryEntry(id);
                        notify("success", pick("Removed from local history.", "Dihapus dari riwayat lokal."));
                    }}
                    onNotify={notify}
                />
            </section>
        </div>
    );
}
