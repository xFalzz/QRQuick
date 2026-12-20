"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, CheckCircle2, Code2, Cpu, RefreshCw, Terminal } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

const CURL_CREATE = `curl -X POST https://qrquicks.vercel.app/api/links \\
  -H "Content-Type: application/json" \\
  -d '{
    "longLink": "https://example.com/launch",
    "customSlug": "launch-2026",
    "label": "Press Kit",
    "iosUrl": "https://apps.apple.com/app/id123456789",
    "maxClicks": 5000
  }'`;

const CURL_STATS = `curl https://qrquicks.vercel.app/api/links/launch-2026`;

const CURL_PATCH = `curl -X PATCH https://qrquicks.vercel.app/api/links/launch-2026 \\
  -H "Content-Type: application/json" \\
  -H "X-Edit-Token: YOUR_PRIVATE_EDIT_TOKEN" \\
  -d '{"longLink": "https://example.com/updated-target"}'`;

export default function DevelopersView() {
    const { pick } = useLang();
    const [health, setHealth] = useState(null);
    const [checking, setChecking] = useState(false);

    const runHealthCheck = async () => {
        setChecking(true);
        try {
            const res = await fetch("/api/health", { signal: AbortSignal.timeout(10_000) });
            const data = await safeReadJson(res);
            setHealth({ ok: res.ok, ...(data || { status: res.ok ? "ok" : "error" }) });
        } catch {
            setHealth({ ok: false, status: "unreachable" });
        } finally {
            setChecking(false);
        }
    };

    const endpoints = [
        {
            method: "POST",
            path: "/api/links",
            limit: pick("25 req / min", "25 req / menit"),
            desc: pick(
                "Create a dynamic short link (supports customSlug, iosUrl, androidUrl, expiresAt, maxClicks, password).",
                "Membuat short link dinamis (mendukung customSlug, iosUrl, androidUrl, expiresAt, maxClicks, password).",
            ),
        },
        {
            method: "GET",
            path: "/api/links/{shortCode}",
            limit: pick("60 req / min", "60 req / menit"),
            desc: pick(
                "Fetch link metadata and 30-day scan analytics (pass X-Edit-Token or owner session for password-protected links).",
                "Mengambil metadata link dan analitik scan 30 hari (sertakan X-Edit-Token atau sesi pemilik untuk link ber-kata sandi).",
            ),
        },
        {
            method: "PATCH",
            path: "/api/links/{shortCode}",
            limit: pick("30 req / min", "30 req / menit"),
            desc: pick(
                "Update destination, routing, pause status, limits, or password using X-Edit-Token or owner session.",
                "Memperbarui URL tujuan, routing, status jeda, batas klik, atau sandi dengan header X-Edit-Token atau sesi pemilik.",
            ),
        },
        {
            method: "DELETE",
            path: "/api/links/{shortCode}",
            limit: pick("30 req / min", "30 req / menit"),
            desc: pick(
                "Permanently delete a short link and its scan events using X-Edit-Token or owner session.",
                "Menghapus permanen short link dan data scan-nya menggunakan header X-Edit-Token atau sesi pemilik.",
            ),
        },
        {
            method: "GET",
            path: "/api/health",
            limit: pick("Public", "Publik"),
            desc: pick(
                "Check live database connectivity and server QRQuick AI availability.",
                "Memeriksa konektivitas database dan ketersediaan QRQuick AI di server.",
            ),
        },
    ];

    return (
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8">
            <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                {pick("REST API v1 · /llms.txt · Agent Ready", "REST API v1 · /llms.txt · Siap AI Agent")}
            </span>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.9rem] leading-[1.08] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-5xl">
                {pick("Developers & AI Agent Integration", "Portal Developer & Integrasi AI Agent")}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--ink-secondary)] sm:text-base">
                {pick(
                    "Automate dynamic short-link creation, inspect scan telemetry, and connect AI agents cleanly using QRQuick JSON endpoints and machine-readable specs.",
                    "Otomatiskan pembuatan short link dinamis, baca telemetri scan, dan hubungkan AI agent secara aman melalui endpoint JSON QRQuick.",
                )}
            </p>

            {/* Live Health Tester */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-start gap-3">
                    <Activity className="mt-0.5 h-5 w-5 text-[var(--status-good)]" aria-hidden="true" />
                    <div>
                        <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                            {pick("Live System Health Check", "Cek Status Sistem Langsung")}
                        </h2>
                        <p className="text-xs text-[var(--ink-secondary)]">
                            {health
                                ? `Status: ${health.status} | DB: ${health.database || "-"} | AI: ${
                                      health.aiConfigured ? pick("enabled", "aktif") : pick("standby", "siaga")
                                  }`
                                : pick(
                                      "Ping GET /api/health to verify live PostgreSQL and AI runtime status.",
                                      "Ping GET /api/health untuk memeriksa koneksi PostgreSQL dan runtime AI.",
                                  )}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={checking}
                        onClick={runHealthCheck}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                    >
                        {checking ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {pick("Ping /api/health", "Uji /api/health")}
                    </button>
                    <a
                        href="/llms.txt"
                        className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-strong)] px-4 font-mono text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                        {pick("View /llms.txt", "Lihat /llms.txt")}
                    </a>
                </div>
            </div>

            {/* Endpoints: Mobile Cards (< md) + Desktop Table (md+) */}
            <section className="mt-8 sm:mt-10">
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    {pick("Public REST Endpoints", "Endpoint REST Publik")}
                </h2>

                <div className="mt-4 space-y-3 md:hidden">
                    {endpoints.map((ep) => (
                        <div
                            key={`${ep.method}-${ep.path}`}
                            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                    <span className="rounded bg-[var(--brand-tint)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--brand-accent)]">
                                        {ep.method}
                                    </span>
                                    <code className="break-all font-mono text-xs font-semibold text-[var(--ink-primary)]">
                                        {ep.path}
                                    </code>
                                </div>
                                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)]">
                                    {ep.limit}
                                </span>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">{ep.desc}</p>
                        </div>
                    ))}
                </div>

                <div className="mt-4 hidden overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] md:block">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs uppercase text-[var(--ink-secondary)]">
                            <tr>
                                <th className="px-4 py-3">{pick("Method", "Metode")}</th>
                                <th className="px-4 py-3">Endpoint</th>
                                <th className="px-4 py-3">{pick("Rate Limit", "Batas Laju")}</th>
                                <th className="px-4 py-3">{pick("Description", "Deskripsi")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                            {endpoints.map((ep) => (
                                <tr key={`${ep.method}-${ep.path}`}>
                                    <td className="px-4 py-3 font-mono text-xs font-bold text-[var(--brand-accent)]">{ep.method}</td>
                                    <td className="px-4 py-3 font-mono text-xs text-[var(--ink-primary)]">{ep.path}</td>
                                    <td className="px-4 py-3 font-mono text-xs text-[var(--ink-secondary)]">{ep.limit}</td>
                                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">{ep.desc}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Code Snippets (min-w-0 prevents <pre> blocks from expanding grid columns on narrow screens) */}
            <section className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 sm:gap-6 lg:grid-cols-2">
                <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                        <Terminal className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                        {pick("1. Create a Smart Short Link", "1. Buat Smart Short Link")}
                    </div>
                    <pre className="mt-3 max-w-full overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)] sm:p-4">
                        <code>{CURL_CREATE}</code>
                    </pre>
                </div>

                <div className="min-w-0 space-y-5 sm:space-y-6">
                    <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                            <Code2 className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            {pick("2. Query Analytics", "2. Ambil Statistik Analitik")}
                        </div>
                        <pre className="mt-3 max-w-full overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)] sm:p-4">
                            <code>{CURL_STATS}</code>
                        </pre>
                    </div>

                    <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                            <Cpu className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            {pick("3. Update Destination with Edit Token", "3. Ubah Tujuan dengan Token Edit")}
                        </div>
                        <pre className="mt-3 max-w-full overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)] sm:p-4">
                            <code>{CURL_PATCH}</code>
                        </pre>
                    </div>
                </div>
            </section>

            {/* AI Agent / MCP Roadmap Card */}
            <section className="mt-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    {pick("AI Agent & MCP Interoperability", "Interoperabilitas AI Agent & MCP")}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {pick(
                        "QRQuick exposes /llms.txt for automatic agent discovery and enforces strict JSON responses with RFC-style error codes (400, 403, 404, 409, 415, 422, 429). Dedicated scoped API keys and a hosted MCP server for enterprise workspaces are planned on the Business tier.",
                        "QRQuick menyediakan /llms.txt untuk penemuan otomatis oleh AI agent dan mengembalikan respons JSON ketat lengkap dengan kode galat standar (400, 403, 404, 409, 415, 422, 429). API key ber-scope dan server MCP terkelola dijadwalkan hadir di paket Business.",
                    )}
                </p>
                <div className="mt-4">
                    <Link
                        href="/security"
                        className="text-sm font-semibold text-[var(--brand-accent)] hover:underline"
                    >
                        {pick("Read our API & AI Security Architecture ->", "Baca Arsitektur Keamanan API & AI ->")}
                    </Link>
                </div>
            </section>
        </div>
    );
}
