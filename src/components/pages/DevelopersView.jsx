"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, Bot, Check, CheckCircle2, Code2, Copy, Cpu, KeyRound, RefreshCw, Terminal } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

const CURL_V1_CREATE = `curl -X POST https://qrquicks.vercel.app/api/v1/links \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer qrq_live_YOUR_API_KEY" \\
  -d '{
    "longLink": "https://example.com/launch",
    "customSlug": "launch-2026",
    "label": "Press Kit",
    "maxClicks": 5000
  }'`;

const CURL_V1_LIST = `curl "https://qrquicks.vercel.app/api/v1/links?limit=20" \\
  -H "Authorization: Bearer qrq_live_YOUR_API_KEY"`;

const CURL_MCP_TOOLS = `curl -X POST https://qrquicks.vercel.app/api/mcp \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer qrq_live_YOUR_API_KEY" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "create_short_link",
      "arguments": {
        "longLink": "https://example.com/menu",
        "label": "AI Agent Menu Link"
      }
    }
  }'`;

const MCP_CLIENT_CONFIG = `{
  "mcpServers": {
    "qrquick": {
      "url": "https://qrquicks.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer qrq_live_YOUR_API_KEY"
      }
    }
  }
}`;

export default function DevelopersView() {
    const { pick } = useLang();
    const [health, setHealth] = useState(null);
    const [checking, setChecking] = useState(false);
    const [copiedMcp, setCopiedMcp] = useState(false);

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

    const handleCopyMcp = async () => {
        try {
            await navigator.clipboard.writeText(MCP_CLIENT_CONFIG);
            setCopiedMcp(true);
            setTimeout(() => setCopiedMcp(false), 2000);
        } catch {
            // ignore
        }
    };

    const endpoints = [
        {
            method: "GET",
            path: "/api/v1/links",
            auth: "Bearer qrq_live_... (links:read)",
            limit: "120 req / min",
            desc: pick(
                "Cursor-paginated list of links owned by your account or API key workspace.",
                "Daftar link terpaginasi cursor milik akun atau workspace API key Anda.",
            ),
        },
        {
            method: "POST",
            path: "/api/v1/links",
            auth: "Bearer qrq_live_... (links:write)",
            limit: "120 req / min",
            desc: pick(
                "Create a screened dynamic short link with customSlug, OS routing, expiry, maxClicks, or password.",
                "Membuat short link dinamis tersaring anti-phishing dengan customSlug, routing OS, kedaluwarsa, maxClicks, atau sandi.",
            ),
        },
        {
            method: "GET",
            path: "/api/v1/links/{code}",
            auth: "Bearer qrq_live_... (links:read | stats:read)",
            limit: "120 req / min",
            desc: pick(
                "Fetch link metadata and 30-day unique/total scan analytics for a scoped short code.",
                "Mengambil metadata link dan analitik scan 30 hari untuk short code dalam cakupan API key.",
            ),
        },
        {
            method: "PATCH / DELETE",
            path: "/api/v1/links/{code}",
            auth: "Bearer qrq_live_... (links:write)",
            limit: "120 req / min",
            desc: pick(
                "Update destination, pause/resume status, limits, or delete a scoped short link.",
                "Memperbarui tujuan, status jeda, batas klik, atau menghapus short link.",
            ),
        },
        {
            method: "POST",
            path: "/api/links/bulk",
            auth: "Session or Bearer (links:write)",
            limit: "6 batches / 10m",
            desc: pick(
                "Batch-create up to 50 anti-phishing-screened dynamic links in one request with optional folderId.",
                "Membuat massal hingga 50 link dinamis tersaring anti-phishing dalam satu permintaan lengkap dengan folderId.",
            ),
        },
        {
            method: "POST",
            path: "/api/mcp",
            auth: "Bearer qrq_live_... (mcp:use)",
            limit: "120 req / min",
            desc: pick(
                "Hosted Model Context Protocol (JSON-RPC 2.0) server exposing 5 tools for AI agents.",
                "Server Hosted Model Context Protocol (JSON-RPC 2.0) yang menyediakan 5 alat siap pakai untuk AI agent.",
            ),
        },
        {
            method: "GET",
            path: "/api/health",
            auth: pick("Public", "Publik"),
            limit: pick("Cached 5s", "Cache 5 dtk"),
            desc: pick(
                "Live readiness probe returning PostgreSQL latency, distributed rate limit backend, and feature status.",
                "Probe kesiapan sistem berisi latensi PostgreSQL, backend rate limit terdistribusi, dan status fitur.",
            ),
        },
    ];

    return (
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8">
            <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                {pick("REST API v1 · Scoped API Keys · Hosted MCP Server", "REST API v1 · API Key Ber-Scope · Hosted MCP Server")}
            </span>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.9rem] leading-[1.08] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-5xl">
                {pick("Developers & AI Agent Platform", "Portal Developer & Platform AI Agent")}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--ink-secondary)] sm:text-base">
                {pick(
                    "Generate scoped qrq_live_ API keys from your Dashboard to automate dynamic short links, bulk campaigns, scan analytics, and direct Model Context Protocol (MCP) tool calls.",
                    "Buat API key qrq_live_ ber-scope dari Dashboard Anda untuk mengotomatisasi short link dinamis, kampanye massal, analitik scan, dan panggilan alat Model Context Protocol (MCP).",
                )}
            </p>

            {/* Quick CTA + Live Health Tester */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-start gap-3">
                    <Activity className="mt-0.5 h-5 w-5 text-[var(--status-good)]" aria-hidden="true" />
                    <div>
                        <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                            {pick("Live System Readiness Probe", "Cek Kesiapan Sistem Langsung")}
                        </h2>
                        <p className="text-xs text-[var(--ink-secondary)]">
                            {health
                                ? `v${health.version || "5.0.0"} | Status: ${health.status} | DB: ${health.database || "-"} (${health.dbLatencyMs ?? "-"}ms) | RateLimit: ${health.distributedRateLimit || "-"} | MCP: active`
                                : pick(
                                      "Ping GET /api/health to verify live PostgreSQL latency, distributed quotas, and MCP readiness.",
                                      "Ping GET /api/health untuk memeriksa latensi PostgreSQL, kuota terdistribusi, dan kesiapan MCP.",
                                  )}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        href="/dashboard"
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                    >
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        {pick("Create API Key in Dashboard", "Buat API Key di Dashboard")}
                    </Link>
                    <button
                        type="button"
                        disabled={checking}
                        onClick={runHealthCheck}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                    >
                        {checking ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {pick("Ping /api/health", "Uji /api/health")}
                    </button>
                    <Link
                        href="/api/mcp"
                        prefetch={false}
                        className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-hairline)] px-4 font-mono text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                        GET /api/mcp
                    </Link>
                </div>
            </div>

            {/* Hosted MCP Server Section */}
            <section className="mt-8 rounded-2xl border border-[var(--brand-solid)]/30 bg-[var(--bg-surface)] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <span className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-tint)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--brand-accent)]">
                            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                            MCP 2025-03-26 · Streamable HTTP
                        </span>
                        <h2 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
                            {pick("Hosted QRQuick MCP Server", "Server Hosted MCP QRQuick")}
                        </h2>
                        <p className="mt-1 max-w-2xl text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Connect Antigravity, Claude Desktop, Cursor, or custom AI agents directly to https://qrquicks.vercel.app/api/mcp with a scoped API key.",
                                "Hubungkan Antigravity, Claude Desktop, Cursor, atau AI agent kustom langsung ke https://qrquicks.vercel.app/api/mcp menggunakan API key ber-scope.",
                            )}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleCopyMcp}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                        {copiedMcp ? <Check className="h-3.5 w-3.5 text-[var(--status-good)]" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedMcp ? pick("Copied JSON", "JSON Disalin") : pick("Copy MCP Config", "Salin Konfigurasi MCP")}
                    </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--ink-primary)]">
                            {pick("Client Configuration (mcpServers)", "Konfigurasi Klien (mcpServers)")}
                        </p>
                        <pre className="mt-2 max-w-full overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)]">
                            <code>{MCP_CLIENT_CONFIG}</code>
                        </pre>
                    </div>
                    <div className="min-w-0 space-y-2">
                        <p className="text-xs font-semibold text-[var(--ink-primary)]">
                            {pick("5 Built-In MCP Tools", "5 Alat MCP Bawaan")}
                        </p>
                        <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)]">
                            <li className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                                <code className="font-mono font-bold text-[var(--brand-accent)]">create_short_link</code>:{" "}
                                {pick("Create an anti-phishing-checked dynamic link", "Buat link dinamis tersaring anti-phishing")}
                            </li>
                            <li className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                                <code className="font-mono font-bold text-[var(--brand-accent)]">list_links</code>:{" "}
                                {pick("Search and paginate your cloud links", "Cari dan daftar link cloud Anda")}
                            </li>
                            <li className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                                <code className="font-mono font-bold text-[var(--brand-accent)]">get_link_stats</code>:{" "}
                                {pick("Query 30-day clicks & unique scan telemetry", "Ambil klik 30 hari & telemetri scan unik")}
                            </li>
                            <li className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                                <code className="font-mono font-bold text-[var(--brand-accent)]">generate_qr_payload</code>:{" "}
                                {pick("Build WiFi, vCard, WhatsApp, Event payloads + WCAG check", "Buat payload WiFi, vCard, WhatsApp, Event + cek WCAG")}
                            </li>
                            <li className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                                <code className="font-mono font-bold text-[var(--brand-accent)]">verify_qris_payload</code>:{" "}
                                {pick("Verify EMVCo QRIS CRC-16 checksum & merchant info", "Verifikasi checksum CRC-16 QRIS EMVCo & data merchant")}
                            </li>
                        </ul>
                    </div>
                </div>
            </section>

            {/* Endpoints: Mobile Cards (< md) + Desktop Table (md+) */}
            <section className="mt-8 sm:mt-10">
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    {pick("REST API v1 & Agent Endpoints", "Endpoint REST API v1 & Agent")}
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
                            <p className="mt-1.5 font-mono text-[11px] text-[var(--brand-accent)]">{ep.auth}</p>
                            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">{ep.desc}</p>
                        </div>
                    ))}
                </div>

                <div className="mt-4 hidden overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] md:block">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs uppercase text-[var(--ink-secondary)]">
                            <tr>
                                <th className="px-4 py-3">{pick("Method", "Metode")}</th>
                                <th className="px-4 py-3">Endpoint</th>
                                <th className="px-4 py-3">{pick("Auth / Scope", "Autentikasi / Scope")}</th>
                                <th className="px-4 py-3">{pick("Limit", "Batas")}</th>
                                <th className="px-4 py-3">{pick("Description", "Deskripsi")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                            {endpoints.map((ep) => (
                                <tr key={`${ep.method}-${ep.path}`}>
                                    <td className="px-4 py-3 font-mono text-xs font-bold text-[var(--brand-accent)]">{ep.method}</td>
                                    <td className="px-4 py-3 font-mono text-xs text-[var(--ink-primary)]">{ep.path}</td>
                                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--ink-secondary)]">{ep.auth}</td>
                                    <td className="px-4 py-3 font-mono text-xs text-[var(--ink-secondary)]">{ep.limit}</td>
                                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">{ep.desc}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Code Snippets */}
            <section className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 sm:gap-6 lg:grid-cols-2">
                <div className="min-w-0 space-y-5">
                    <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                            <Terminal className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            {pick("1. Create Short Link (API v1)", "1. Buat Short Link (API v1)")}
                        </div>
                        <pre className="mt-3 max-w-full overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)] sm:p-4">
                            <code>{CURL_V1_CREATE}</code>
                        </pre>
                    </div>

                    <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                            <Code2 className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            {pick("2. List Paginated Links", "2. Ambil Daftar Link Terpaginasi")}
                        </div>
                        <pre className="mt-3 max-w-full overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)] sm:p-4">
                            <code>{CURL_V1_LIST}</code>
                        </pre>
                    </div>
                </div>

                <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                        <Cpu className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                        {pick("3. Call Hosted MCP Tool (JSON-RPC 2.0)", "3. Panggil Alat Hosted MCP (JSON-RPC 2.0)")}
                    </div>
                    <pre className="mt-3 max-w-full overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)] sm:p-4">
                        <code>{CURL_MCP_TOOLS}</code>
                    </pre>
                    <div className="mt-4 flex flex-wrap gap-4 text-xs">
                        <a href="/llms.txt" className="font-mono font-semibold text-[var(--brand-accent)] hover:underline">
                            /llms.txt
                        </a>
                        <a href="/llms-full.txt" className="font-mono font-semibold text-[var(--brand-accent)] hover:underline">
                            /llms-full.txt
                        </a>
                        <Link href="/security" className="font-semibold text-[var(--brand-accent)] hover:underline">
                            {pick("Security Architecture ->", "Arsitektur Keamanan ->")}
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    );
}
