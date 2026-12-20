"use client";

import { BarChart3, Clock, Copy, QrCode, Trash2 } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export default function LocalHistoryPanel({ items, onRestore, onInspect, onRemove, onNotify }) {
    const { pick } = useLang();

    if (!items || items.length === 0) {
        return (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-14 text-center">
                <Clock className="mx-auto h-10 w-10 text-[var(--ink-secondary)]" aria-hidden="true" />
                <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    {pick("No saved QR codes yet", "Belum ada QR code tersimpan")}
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                    {pick(
                        "Every QR code you generate is stored privately in this browser so you can re-export or check stats anytime.",
                        "Setiap QR code yang Anda buat tersimpan privat di browser ini agar bisa diekspor ulang atau dicek statistiknya kapan saja.",
                    )}
                </p>
            </div>
        );
    }

    return (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        {pick("Recent browser workspace", "Riwayat workspace browser")}
                    </h2>
                    <p className="text-sm text-[var(--ink-secondary)]">
                        {pick(
                            `Stored locally on this device (${items.length} saved). Guest dynamic entries include your private edit token.`,
                            `Tersimpan lokal di perangkat ini (${items.length} tersimpan). Entri dinamis tamu menyimpan token edit privat Anda.`,
                        )}
                    </p>
                </div>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
                {items.map((item) => (
                    <div key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-semibold uppercase text-[var(--ink-primary)]">
                                    {item.qrType}
                                </span>
                                <span
                                    className={`rounded-md px-2 py-0.5 font-mono text-xs font-medium ${
                                        item.mode === "dynamic"
                                            ? "bg-[var(--brand-tint)] text-[var(--brand-accent)]"
                                            : "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                    }`}
                                >
                                    {item.mode === "dynamic"
                                        ? pick(`Dynamic · /${item.shortLink}`, `Dinamis · /${item.shortLink}`)
                                        : pick("Static", "Statis")}
                                </span>
                                {item.label ? (
                                    <span className="text-xs font-medium text-[var(--ink-primary)]">{item.label}</span>
                                ) : null}
                            </div>
                            <p
                                className="truncate font-mono text-xs text-[var(--ink-secondary)]"
                                title={item.longLink || item.encodedValue}
                            >
                                {item.longLink || item.encodedValue}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => onRestore(item)}
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                            >
                                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                                {pick("Load", "Muat")}
                            </button>

                            {item.shortLink ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => onInspect(item.shortLink)}
                                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)]"
                                    >
                                        <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                                        {pick("Stats", "Statistik")}
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={pick(
                                            `Copy short URL for ${item.shortLink}`,
                                            `Salin short URL untuk ${item.shortLink}`,
                                        )}
                                        onClick={async () => {
                                            try {
                                                await navigator.clipboard.writeText(item.encodedValue);
                                                onNotify("success", pick("Short link copied.", "Short link disalin."));
                                            } catch {
                                                onNotify("error", pick("Could not copy link.", "Gagal menyalin link."));
                                            }
                                        }}
                                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                                    >
                                        <Copy className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                </>
                            ) : null}

                            <button
                                type="button"
                                aria-label={pick("Remove item from browser history", "Hapus item dari riwayat browser")}
                                onClick={() => onRemove(item.id)}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                            >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
