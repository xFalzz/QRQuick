"use client";

import { useState } from "react";
import Link from "next/link";
import { Bot, Check, Copy, KeyRound, Plus, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

const ALL_SCOPES = [
    { id: "links:read", labelEn: "links:read (List & view links)", labelId: "links:read (Lihat daftar link)" },
    { id: "links:write", labelEn: "links:write (Create, edit, bulk, delete)", labelId: "links:write (Buat, edit, massal, hapus)" },
    { id: "stats:read", labelEn: "stats:read (Read 30-day scan analytics)", labelId: "stats:read (Baca analitik scan 30 hari)" },
    { id: "mcp:use", labelEn: "mcp:use (Connect AI Agents via /api/mcp)", labelId: "mcp:use (Hubungkan AI Agent via /api/mcp)" },
];

export default function ApiKeysMcpPanel({ apiKeys = [], workspaces = [], onRefreshDashboard, onNotify }) {
    const { lang, pick } = useLang();

    const [keyName, setKeyName] = useState("");
    const [selectedScopes, setSelectedScopes] = useState(["links:read", "links:write", "stats:read", "mcp:use"]);
    const [workspaceId, setWorkspaceId] = useState("");
    const [expiresInDays, setExpiresInDays] = useState("90");
    const [creating, setCreating] = useState(false);
    const [createdSecret, setCreatedSecret] = useState(null);
    const [copiedSecret, setCopiedSecret] = useState(false);
    const [copiedMcp, setCopiedMcp] = useState(false);
    const [revokingId, setRevokingId] = useState("");

    const editableWorkspaces = workspaces.filter((w) => w.role === "ADMIN" || w.role === "EDITOR");

    const toggleScope = (scopeId) => {
        setSelectedScopes((prev) =>
            prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId],
        );
    };

    const handleCreateKey = async (e) => {
        e.preventDefault();
        if (keyName.trim().length < 2 || selectedScopes.length === 0) return;
        setCreating(true);
        setCreatedSecret(null);
        try {
            const res = await fetch("/api/keys", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: keyName.trim(),
                    scopes: selectedScopes,
                    workspaceId: workspaceId || null,
                    expiresInDays: expiresInDays ? Number(expiresInDays) : null,
                }),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify("error", data?.message || pick("Could not generate API key.", "Gagal membuat API key."));
                return;
            }
            setKeyName("");
            setCreatedSecret(data.secret);
            onNotify("success", pick("Scoped API key generated. Copy it now.", "API key ber-scope berhasil dibuat. Salin sekarang."));
            await onRefreshDashboard();
        } catch {
            onNotify("error", pick("Network error creating API key.", "Kesalahan jaringan saat membuat API key."));
        } finally {
            setCreating(false);
        }
    };

    const handleRevoke = async (id) => {
        setRevokingId(id);
        try {
            const res = await fetch(`/api/keys/${encodeURIComponent(id)}`, { method: "DELETE" });
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify("error", data?.message || pick("Failed to revoke key.", "Gagal mencabut API key."));
                return;
            }
            onNotify("success", pick("API key revoked immediately.", "API key langsung dicabut."));
            await onRefreshDashboard();
        } catch {
            onNotify("error", pick("Network error revoking key.", "Kesalahan jaringan."));
        } finally {
            setRevokingId("");
        }
    };

    const mcpSnippet = JSON.stringify(
        {
            mcpServers: {
                qrquick: {
                    url: "https://qrquicks.vercel.app/api/mcp",
                    headers: {
                        Authorization: `Bearer ${createdSecret || "qrq_live_YOUR_API_KEY"}`,
                    },
                },
            },
        },
        null,
        2,
    );

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Create Scoped API Key */}
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex items-center gap-2">
                        <KeyRound className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Generate Scoped API Key", "Buat API Key Ber-Scope")}
                        </h2>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {pick(
                            "Keys are SHA-256 hashed in PostgreSQL, rate-limited at 120 req/min, and work with both /api/v1/* and /api/mcp.",
                            "Key di-hash SHA-256 di PostgreSQL, dibatasi 120 req/menit, dan berlaku untuk /api/v1/* serta /api/mcp.",
                        )}
                    </p>

                    <form onSubmit={handleCreateKey} className="mt-4 space-y-4">
                        <div className="space-y-1">
                            <label htmlFor="api-key-name" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Key Label", "Label Key")}
                            </label>
                            <input
                                id="api-key-name"
                                type="text"
                                required
                                maxLength={80}
                                className="qr-input text-sm"
                                placeholder={pick("e.g. Claude MCP Agent, Production Backend", "mis. Claude MCP Agent, Backend Toko")}
                                value={keyName}
                                onChange={(e) => setKeyName(e.target.value)}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                                <label htmlFor="api-key-ws" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {pick("Scope to Workspace", "Cakupan Workspace")}
                                </label>
                                <select
                                    id="api-key-ws"
                                    className="qr-input text-xs"
                                    value={workspaceId}
                                    onChange={(e) => setWorkspaceId(e.target.value)}
                                >
                                    <option value="">{pick("Personal Account", "Akun Pribadi")}</option>
                                    {editableWorkspaces.map((ws) => (
                                        <option key={ws.id} value={ws.id}>
                                            {ws.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="api-key-exp" className="block text-xs font-medium text-[var(--ink-primary)]">
                                    {pick("Expiration", "Masa Berlaku")}
                                </label>
                                <select
                                    id="api-key-exp"
                                    className="qr-input text-xs"
                                    value={expiresInDays}
                                    onChange={(e) => setExpiresInDays(e.target.value)}
                                >
                                    <option value="30">{pick("30 days", "30 hari")}</option>
                                    <option value="90">{pick("90 days (Recommended)", "90 hari (Disarankan)")}</option>
                                    <option value="365">{pick("1 year", "1 tahun")}</option>
                                    <option value="">{pick("Never expires", "Tanpa batas waktu")}</option>
                                </select>
                            </div>
                        </div>

                        <fieldset className="space-y-2">
                            <legend className="text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Permissions (Least Privilege)", "Izin Akses (Least Privilege)")}
                            </legend>
                            <div className="space-y-1.5">
                                {ALL_SCOPES.map((sc) => (
                                    <label
                                        key={sc.id}
                                        className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedScopes.includes(sc.id)}
                                            onChange={() => toggleScope(sc.id)}
                                        />
                                        <span className="font-mono text-[var(--ink-primary)]">
                                            {lang === "id" ? sc.labelId : sc.labelEn}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <button
                            type="submit"
                            disabled={creating || keyName.trim().length < 2 || selectedScopes.length === 0}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                        >
                            {creating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                            {creating ? pick("Generating...", "Membuat...") : pick("Create Scoped API Key", "Buat API Key Ber-Scope")}
                        </button>
                    </form>

                    {createdSecret ? (
                        <div className="mt-4 space-y-2 rounded-xl border border-[var(--status-warn)] bg-[var(--status-warn-bg)] p-4">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--status-warn)]">
                                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                                {pick("Save this secret now: it will never be shown again", "Simpan kunci ini sekarang: tidak akan ditampilkan lagi")}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <code className="min-w-0 flex-1 break-all rounded bg-[var(--bg-surface)] px-2.5 py-2 font-mono text-xs text-[var(--ink-primary)]">
                                    {createdSecret}
                                </code>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await navigator.clipboard.writeText(createdSecret);
                                        setCopiedSecret(true);
                                        setTimeout(() => setCopiedSecret(false), 2000);
                                    }}
                                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-3 text-xs font-semibold text-white"
                                >
                                    {copiedSecret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                    {copiedSecret ? pick("Copied", "Disalin") : pick("Copy", "Salin")}
                                </button>
                            </div>
                        </div>
                    ) : null}
                </section>

                {/* Hosted MCP Quick-Connect Card */}
                <section className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Bot className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                {pick("Connect AI Agents (MCP)", "Hubungkan AI Agent (MCP)")}
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={async () => {
                                await navigator.clipboard.writeText(mcpSnippet);
                                setCopiedMcp(true);
                                setTimeout(() => setCopiedMcp(false), 2000);
                            }}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                            {copiedMcp ? <Check className="h-3.5 w-3.5 text-[var(--status-good)]" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedMcp ? pick("Copied", "Disalin") : pick("Copy JSON", "Salin JSON")}
                        </button>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {pick(
                            "Paste into Antigravity, Claude Desktop, or Cursor MCP configuration to let AI agents create screened short links, inspect analytics, generate QR payloads, and verify QRIS CRC-16.",
                            "Tempel ke konfigurasi MCP Antigravity, Claude Desktop, atau Cursor agar AI agent dapat membuat short link aman, membaca analitik, membuat payload QR, dan memverifikasi QRIS CRC-16.",
                        )}
                    </p>
                    <pre className="mt-4 max-w-full overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)]">
                        <code>{mcpSnippet}</code>
                    </pre>
                    <Link
                        href="/developers"
                        className="mt-4 inline-block text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                    >
                        {pick("Open full REST API v1 & MCP Reference ->", "Buka Dokumentasi REST API v1 & MCP ->")}
                    </Link>
                </section>
            </div>

            {/* Active & Revoked Keys Table */}
            <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                    {pick(`Your API Keys (${apiKeys.length})`, `Daftar API Key Anda (${apiKeys.length})`)}
                </h3>
                {apiKeys.length === 0 ? (
                    <p className="mt-3 text-xs text-[var(--ink-secondary)]">
                        {pick("No API keys generated yet.", "Belum ada API key yang dibuat.")}
                    </p>
                ) : (
                    <div className="mt-4 divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)]">
                        {apiKeys.map((k) => {
                            const revoked = Boolean(k.revokedAt);
                            return (
                                <div key={k.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-bold text-[var(--ink-primary)]">{k.name}</span>
                                            <code className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px]">
                                                {k.keyPrefix}...
                                            </code>
                                            <span
                                                className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                                    revoked
                                                        ? "bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                                                        : "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                                }`}
                                            >
                                                {revoked ? pick("Revoked", "Dicabut") : pick("Active", "Aktif")}
                                            </span>
                                            {k.workspace?.name ? (
                                                <span className="rounded bg-[var(--brand-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-accent)]">
                                                    {k.workspace.name}
                                                </span>
                                            ) : null}
                                        </div>
                                        <p className="font-mono text-[11px] text-[var(--ink-secondary)]">
                                            {(k.scopes || []).join(", ")}
                                            {k.lastUsedAt
                                                ? ` · ${pick("Last used", "Terakhir dipakai")}: ${new Date(k.lastUsedAt).toLocaleDateString(lang === "id" ? "id-ID" : "en-US")}`
                                                : ` · ${pick("Unused", "Belum dipakai")}`}
                                        </p>
                                    </div>
                                    {!revoked ? (
                                        <button
                                            type="button"
                                            disabled={revokingId === k.id}
                                            onClick={() => handleRevoke(k.id)}
                                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--status-danger)] px-3 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] disabled:opacity-45"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                            {pick("Revoke", "Cabut")}
                                        </button>
                                    ) : null}
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}
