"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, FolderPlus, Plus, RefreshCw, Shield, Trash2, UserPlus, Users } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

const FOLDER_COLORS = ["#1D4ED8", "#047857", "#B45309", "#B91C1C", "#6D28D9", "#0F172A"];

export default function TeamWorkspacesPanel({
    workspaces = [],
    folders = [],
    activeWorkspaceId = "",
    onSelectWorkspace,
    onRefreshDashboard,
    onNotify,
}) {
    const { pick } = useLang();

    const [newWsName, setNewWsName] = useState("");
    const [creatingWs, setCreatingWs] = useState(false);

    const [selectedWsDetail, setSelectedWsDetail] = useState(null);
    const [loadingDetail, setLoadingDetail] = useState(false);

    const [inviteEmail, setInviteEmail] = useState("");
    const [inviteRole, setInviteRole] = useState("EDITOR");
    const [inviting, setInviting] = useState(false);
    const [latestInviteUrl, setLatestInviteUrl] = useState("");
    const [copiedInvite, setCopiedInvite] = useState(false);

    const [newFolderName, setNewFolderName] = useState("");
    const [newFolderColor, setNewFolderColor] = useState("#1D4ED8");
    const [creatingFolder, setCreatingFolder] = useState(false);

    const loadWorkspaceDetail = useCallback(async (wsId) => {
        if (!wsId) {
            setSelectedWsDetail(null);
            return;
        }
        setLoadingDetail(true);
        try {
            const res = await fetch(`/api/workspaces/${encodeURIComponent(wsId)}`, {
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (res.ok && data?.workspace) {
                setSelectedWsDetail(data.workspace);
            }
        } catch {
            // ignore
        } finally {
            setLoadingDetail(false);
        }
    }, []);

    useEffect(() => {
        if (!activeWorkspaceId) return;
        let active = true;
        fetch(`/api/workspaces/${encodeURIComponent(activeWorkspaceId)}`, {
            signal: AbortSignal.timeout(10_000),
        })
            .then(async (res) => {
                const data = await safeReadJson(res);
                if (active && res.ok && data?.workspace) {
                    setSelectedWsDetail(data.workspace);
                }
            })
            .catch(() => {})
            .finally(() => {
                if (active) setLoadingDetail(false);
            });
        return () => {
            active = false;
        };
    }, [activeWorkspaceId]);

    const visibleWsDetail = activeWorkspaceId && selectedWsDetail?.id === activeWorkspaceId ? selectedWsDetail : null;

    const handleCreateWorkspace = async (e) => {
        e.preventDefault();
        if (newWsName.trim().length < 2) return;
        setCreatingWs(true);
        try {
            const res = await fetch("/api/workspaces", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: newWsName.trim() }),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify("error", data?.message || pick("Could not create workspace.", "Gagal membuat workspace."));
                return;
            }
            setNewWsName("");
            onNotify("success", pick(`Workspace "${data.workspace.name}" created.`, `Workspace "${data.workspace.name}" berhasil dibuat.`));
            onSelectWorkspace(data.workspace.id);
            await onRefreshDashboard(data.workspace.id, "");
        } catch {
            onNotify("error", pick("Network error creating workspace.", "Kesalahan jaringan saat membuat workspace."));
        } finally {
            setCreatingWs(false);
        }
    };

    const handleInviteMember = async (e) => {
        e.preventDefault();
        if (!activeWorkspaceId || !inviteEmail.trim()) return;
        setInviting(true);
        setLatestInviteUrl("");
        try {
            const res = await fetch(`/api/workspaces/${encodeURIComponent(activeWorkspaceId)}/members`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify("error", data?.message || pick("Could not send invitation.", "Gagal mengirim undangan."));
                return;
            }
            setInviteEmail("");
            setLatestInviteUrl(data.inviteUrl || "");
            onNotify(
                "success",
                data.emailSent
                    ? pick("Invitation email sent and shareable invite link ready.", "Email undangan terkirim dan tautan siap dibagikan.")
                    : pick("Invitation created! Copy the shareable invite link below.", "Undangan dibuat! Salin tautan undangan di bawah ini."),
            );
            await loadWorkspaceDetail(activeWorkspaceId);
        } catch {
            onNotify("error", pick("Network error inviting member.", "Kesalahan jaringan saat mengundang anggota."));
        } finally {
            setInviting(false);
        }
    };

    const handleRoleChange = async (memberUserId, nextRole) => {
        if (!activeWorkspaceId) return;
        try {
            const res = await fetch(`/api/workspaces/${encodeURIComponent(activeWorkspaceId)}/members`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ memberUserId, role: nextRole }),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify("error", data?.message || pick("Could not change role.", "Gagal mengubah peran."));
                return;
            }
            onNotify("success", pick("Member role updated.", "Peran anggota diperbarui."));
            await loadWorkspaceDetail(activeWorkspaceId);
        } catch {
            onNotify("error", pick("Network error updating role.", "Kesalahan jaringan saat mengubah peran."));
        }
    };

    const handleRemoveMember = async (memberUserId) => {
        if (!activeWorkspaceId) return;
        try {
            const res = await fetch(
                `/api/workspaces/${encodeURIComponent(activeWorkspaceId)}/members?userId=${encodeURIComponent(memberUserId)}`,
                { method: "DELETE" },
            );
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify("error", data?.message || pick("Could not remove member.", "Gagal menghapus anggota."));
                return;
            }
            onNotify("success", pick("Member removed.", "Anggota dihapus."));
            await loadWorkspaceDetail(activeWorkspaceId);
            await onRefreshDashboard(activeWorkspaceId, "");
        } catch {
            onNotify("error", pick("Network error removing member.", "Kesalahan jaringan."));
        }
    };

    const handleCreateFolder = async (e) => {
        e.preventDefault();
        if (!newFolderName.trim()) return;
        setCreatingFolder(true);
        try {
            const res = await fetch("/api/folders", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: newFolderName.trim(),
                    color: newFolderColor,
                    workspaceId: activeWorkspaceId || null,
                }),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify("error", data?.message || pick("Could not create folder.", "Gagal membuat folder."));
                return;
            }
            setNewFolderName("");
            onNotify("success", pick(`Folder "${data.folder.name}" created.`, `Folder "${data.folder.name}" dibuat.`));
            await onRefreshDashboard(activeWorkspaceId, "");
            if (activeWorkspaceId) await loadWorkspaceDetail(activeWorkspaceId);
        } catch {
            onNotify("error", pick("Network error creating folder.", "Kesalahan jaringan saat membuat folder."));
        } finally {
            setCreatingFolder(false);
        }
    };

    const handleDeleteFolder = async (folderId) => {
        try {
            const res = await fetch(`/api/folders?id=${encodeURIComponent(folderId)}`, { method: "DELETE" });
            const data = await safeReadJson(res);
            if (!res.ok) {
                onNotify("error", data?.message || pick("Could not delete folder.", "Gagal menghapus folder."));
                return;
            }
            onNotify("success", pick("Campaign folder deleted.", "Folder kampanye dihapus."));
            await onRefreshDashboard(activeWorkspaceId, "");
        } catch {
            onNotify("error", pick("Network error deleting folder.", "Kesalahan jaringan."));
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Team Workspaces Card */}
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex items-center gap-2">
                        <Users className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Team Workspaces & RBAC", "Workspace Tim & Peran RBAC")}
                        </h2>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {pick(
                            "Organize client or company QR campaigns with strict server-enforced ADMIN, EDITOR, and VIEWER roles.",
                            "Kelola kampanye QR klien atau tim dengan peran ADMIN, EDITOR, dan VIEWER yang dijaga ketat di server.",
                        )}
                    </p>

                    <form onSubmit={handleCreateWorkspace} className="mt-4 flex flex-col gap-2 sm:flex-row">
                        <input
                            type="text"
                            maxLength={80}
                            className="qr-input flex-1 text-sm"
                            placeholder={pick("New workspace name (e.g. Marketing Team)", "Nama workspace baru (mis. Tim Marketing)")}
                            value={newWsName}
                            onChange={(e) => setNewWsName(e.target.value)}
                        />
                        <button
                            type="submit"
                            disabled={creatingWs || newWsName.trim().length < 2}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                        >
                            {creatingWs ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-4 w-4" />}
                            {pick("Create", "Buat")}
                        </button>
                    </form>

                    <div className="mt-4 space-y-2">
                        <button
                            type="button"
                            onClick={() => onSelectWorkspace("")}
                            className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors ${
                                !activeWorkspaceId
                                    ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] font-semibold text-[var(--brand-accent)]"
                                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            }`}
                        >
                            <span>{pick("Personal Account (Default)", "Akun Pribadi (Bawaan)")}</span>
                            <span className="font-mono text-[11px] uppercase">OWNER</span>
                        </button>

                        {workspaces.map((ws) => (
                            <button
                                key={ws.id}
                                type="button"
                                onClick={() => onSelectWorkspace(ws.id)}
                                className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors ${
                                    activeWorkspaceId === ws.id
                                        ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] font-semibold text-[var(--brand-accent)]"
                                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                }`}
                            >
                                <span className="min-w-0 truncate">
                                    {ws.name}{" "}
                                    <span className="font-normal text-[var(--ink-secondary)]">
                                        ({ws.memberCount} {pick("members", "anggota")} · {ws.linkCount} {pick("links", "link")})
                                    </span>
                                </span>
                                <span className="ml-2 shrink-0 rounded bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] font-bold">
                                    {ws.role}
                                </span>
                            </button>
                        ))}
                    </div>
                </section>

                {/* Campaign Folders Card */}
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex items-center gap-2">
                        <FolderPlus className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Campaign Folders", "Folder Kampanye")}
                        </h2>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {activeWorkspaceId
                            ? pick("Folders scoped to the currently selected team workspace.", "Folder khusus untuk workspace tim yang sedang aktif.")
                            : pick("Personal campaign folders to organize QR codes & bulk launches.", "Folder kampanye pribadi untuk mengelompokkan QR & batch peluncuran.")}
                    </p>

                    <form onSubmit={handleCreateFolder} className="mt-4 space-y-2.5">
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                                type="text"
                                maxLength={64}
                                className="qr-input flex-1 text-sm"
                                placeholder={pick("Folder name (e.g. Ramadan 2026, Table Menus)", "Nama folder (mis. Ramadan 2026, Menu Meja)")}
                                value={newFolderName}
                                onChange={(e) => setNewFolderName(e.target.value)}
                            />
                            <button
                                type="submit"
                                disabled={creatingFolder || !newFolderName.trim()}
                                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                            >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                {pick("Add Folder", "Tambah Folder")}
                            </button>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-[var(--ink-secondary)]">{pick("Tag color:", "Warna label:")}</span>
                            {FOLDER_COLORS.map((hex) => (
                                <button
                                    key={hex}
                                    type="button"
                                    aria-label={`Select color ${hex}`}
                                    onClick={() => setNewFolderColor(hex)}
                                    className={`h-6 w-6 rounded-full border-2 ${
                                        newFolderColor === hex ? "border-[var(--ink-primary)] scale-110" : "border-transparent"
                                    }`}
                                    style={{ backgroundColor: hex }}
                                />
                            ))}
                        </div>
                    </form>

                    <div className="mt-4 space-y-2">
                        {folders.length === 0 ? (
                            <p className="rounded-lg border border-dashed border-[var(--border-hairline)] p-4 text-center text-xs text-[var(--ink-secondary)]">
                                {pick("No campaign folders yet in this scope.", "Belum ada folder kampanye di cakupan ini.")}
                            </p>
                        ) : (
                            folders.map((folder) => (
                                <div
                                    key={folder.id}
                                    className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: folder.color }} />
                                        <span className="font-semibold text-[var(--ink-primary)]">{folder.name}</span>
                                        <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                                            ({folder.linkCount})
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        aria-label={pick(`Delete folder ${folder.name}`, `Hapus folder ${folder.name}`)}
                                        onClick={() => handleDeleteFolder(folder.id)}
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:text-[var(--status-danger)]"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </section>
            </div>

            {/* Active Workspace Member & Invite Management */}
            {activeWorkspaceId ? (
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Shield className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                            <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                {visibleWsDetail?.name || pick("Workspace Members", "Anggota Workspace")}
                            </h3>
                        </div>
                        {visibleWsDetail?.myRole ? (
                            <span className="rounded bg-[var(--brand-tint)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--brand-accent)]">
                                {pick(`Your role: ${visibleWsDetail.myRole}`, `Peran Anda: ${visibleWsDetail.myRole}`)}
                            </span>
                        ) : null}
                    </div>

                    {loadingDetail ? (
                        <div className="mt-4 h-20 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
                    ) : visibleWsDetail ? (
                        <div className="mt-4 space-y-5">
                            {visibleWsDetail.myRole === "ADMIN" ? (
                                <form
                                    onSubmit={handleInviteMember}
                                    className="grid grid-cols-1 gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:grid-cols-[1fr_140px_auto]"
                                >
                                    <input
                                        type="email"
                                        required
                                        className="qr-input text-sm"
                                        placeholder={pick("Teammate email address", "Alamat email anggota tim")}
                                        value={inviteEmail}
                                        onChange={(e) => setInviteEmail(e.target.value)}
                                    />
                                    <select
                                        className="qr-input text-xs font-semibold"
                                        value={inviteRole}
                                        onChange={(e) => setInviteRole(e.target.value)}
                                    >
                                        <option value="ADMIN">ADMIN</option>
                                        <option value="EDITOR">EDITOR</option>
                                        <option value="VIEWER">VIEWER</option>
                                    </select>
                                    <button
                                        type="submit"
                                        disabled={inviting}
                                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-45"
                                    >
                                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                                        {inviting ? pick("Inviting...", "Mengundang...") : pick("Invite", "Undang")}
                                    </button>
                                </form>
                            ) : null}

                            {latestInviteUrl ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--status-good)] bg-[var(--status-good-bg)] p-3 text-xs text-[var(--status-good)]">
                                    <code className="break-all font-mono">{latestInviteUrl}</code>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await navigator.clipboard.writeText(latestInviteUrl);
                                            setCopiedInvite(true);
                                            setTimeout(() => setCopiedInvite(false), 2000);
                                        }}
                                        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md bg-[var(--bg-surface)] px-3 font-semibold text-[var(--ink-primary)]"
                                    >
                                        {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                        {copiedInvite ? pick("Copied", "Disalin") : pick("Copy Invite Link", "Salin Tautan")}
                                    </button>
                                </div>
                            ) : null}

                            <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)]">
                                {visibleWsDetail.members.map((m) => (
                                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                                        <div>
                                            <p className="font-semibold text-[var(--ink-primary)]">{m.name}</p>
                                            <p className="font-mono text-[11px] text-[var(--ink-secondary)]">{m.email}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {visibleWsDetail.myRole === "ADMIN" ? (
                                                <>
                                                    <select
                                                        aria-label={`Role for ${m.email}`}
                                                        value={m.role}
                                                        onChange={(e) => handleRoleChange(m.userId, e.target.value)}
                                                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs font-semibold"
                                                    >
                                                        <option value="ADMIN">ADMIN</option>
                                                        <option value="EDITOR">EDITOR</option>
                                                        <option value="VIEWER">VIEWER</option>
                                                    </select>
                                                    <button
                                                        type="button"
                                                        aria-label={`Remove ${m.email}`}
                                                        onClick={() => handleRemoveMember(m.userId)}
                                                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--status-danger)] hover:text-[var(--status-danger)]"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                                    </button>
                                                </>
                                            ) : (
                                                <span className="rounded bg-[var(--bg-subtle)] px-2 py-1 font-mono font-bold">
                                                    {m.role}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : null}
                </section>
            ) : null}
        </div>
    );
}
