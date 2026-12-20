"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    BarChart3,
    Check,
    CheckCircle2,
    CloudUpload,
    Copy,
    CreditCard,
    ExternalLink,
    Folder,
    KeyRound,
    Link2,
    Lock,
    LogOut,
    Mail,
    Pause,
    Play,
    Plus,
    QrCode,
    RefreshCw,
    Search,
    ShieldAlert,
    ShieldCheck,
    Smartphone,
    Sparkles,
    Trash2,
    User,
    Users,
    UtensilsCrossed,
    X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useLang } from "@/components/LanguageProvider";
import {
    clearEditTokensByShortCodes,
    loadHistory,
    removeHistoryEntry,
    subscribeHistory,
} from "@/features/qr-studio/history-store";
import { safeReadJson } from "@/lib/utils";
import PlanUpgradeCard from "@/features/billing/PlanUpgradeCard";
import TeamWorkspacesPanel from "@/features/dashboard/TeamWorkspacesPanel";
import ApiKeysMcpPanel from "@/features/dashboard/ApiKeysMcpPanel";

const EMPTY_HISTORY = [];

export default function DashboardClient({ initialUser }) {
    const router = useRouter();
    const { lang, pick } = useLang();

    const [activeTab, setActiveTab] = useState("links");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [userInfo, setUserInfo] = useState(initialUser);
    const [stats, setStats] = useState({ totalLinks: 0, activeLinks: 0, totalClicks: 0, protectedLinks: 0 });
    const [links, setLinks] = useState([]);
    const [waitlist, setWaitlist] = useState([]);
    const [workspaces, setWorkspaces] = useState([]);
    const [folders, setFolders] = useState([]);
    const [apiKeys, setApiKeys] = useState([]);
    const [bioPages, setBioPages] = useState([]);

    const [activeWorkspaceId, setActiveWorkspaceId] = useState("");
    const [activeWorkspaceRole, setActiveWorkspaceRole] = useState(null);
    const [activeFolderId, setActiveFolderId] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [copiedCode, setCopiedCode] = useState("");
    const [confirmDeleteCode, setConfirmDeleteCode] = useState("");
    const [busyCode, setBusyCode] = useState("");
    const [claiming, setClaiming] = useState(false);
    const [sendingVerify, setSendingVerify] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const [toast, setToast] = useState(null);

    const copyTimerRef = useRef(null);
    const tabRefs = useRef({});
    const tabIds = ["links", "team", "keys", "bio", "billing", "account"];

    const localHistory = useSyncExternalStore(subscribeHistory, loadHistory, () => EMPTY_HISTORY);

    const canMutateScope = !activeWorkspaceId || activeWorkspaceRole === "ADMIN" || activeWorkspaceRole === "EDITOR";

    const handleTabKeyDown = (event, currentIndex) => {
        let nextIndex = null;
        if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabIds.length;
        else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabIds.length) % tabIds.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabIds.length - 1;

        if (nextIndex !== null) {
            event.preventDefault();
            const nextId = tabIds[nextIndex];
            setActiveTab(nextId);
            tabRefs.current[nextId]?.focus();
        }
    };

    const notify = useCallback((type, message) => {
        setToast({ type, message, id: Date.now() });
    }, []);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4500);
        return () => clearTimeout(timer);
    }, [toast]);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    const fetchDashboard = useCallback(
        async (wsOverride = activeWorkspaceId, folderOverride = activeFolderId) => {
            setLoading(true);
            setError(null);
            try {
                const params = new URLSearchParams();
                if (wsOverride) params.set("workspaceId", wsOverride);
                if (folderOverride) params.set("folderId", folderOverride);
                const query = params.toString() ? `?${params.toString()}` : "";

                const res = await fetch(`/api/dashboard/links${query}`, {
                    signal: AbortSignal.timeout(10_000),
                });
                const data = await safeReadJson(res);
                if (res.status === 401) {
                    router.push("/login?next=/dashboard");
                    return;
                }
                if (!res.ok || !data?.stats) {
                    setError(data?.message || pick("Could not load dashboard links.", "Gagal memuat daftar link dashboard."));
                    return;
                }
                if (data.user) setUserInfo(data.user);
                setStats(data.stats);
                setLinks(data.links || []);
                setWaitlist(data.waitlist || []);
                setWorkspaces(data.workspaces || []);
                setFolders(data.folders || []);
                setApiKeys(data.apiKeys || []);
                setBioPages(data.bioPages || []);
                setActiveWorkspaceRole(data.activeWorkspaceRole || null);
            } catch {
                setError(pick("Network error loading dashboard.", "Kesalahan jaringan saat memuat dashboard."));
            } finally {
                setLoading(false);
            }
        },
        [activeFolderId, activeWorkspaceId, pick, router],
    );

    useEffect(() => {
        let active = true;
        const params = new URLSearchParams();
        if (activeWorkspaceId) params.set("workspaceId", activeWorkspaceId);
        if (activeFolderId) params.set("folderId", activeFolderId);
        const query = params.toString() ? `?${params.toString()}` : "";

        fetch(`/api/dashboard/links${query}`, { signal: AbortSignal.timeout(10_000) })
            .then(async (res) => {
                const data = await safeReadJson(res);
                if (!active) return;
                if (res.status === 401) {
                    router.push("/login?next=/dashboard");
                    return;
                }
                if (!res.ok || !data?.stats) {
                    setError(data?.message || pick("Could not load dashboard.", "Gagal memuat dashboard."));
                    setLoading(false);
                    return;
                }
                setError(null);
                if (data.user) setUserInfo(data.user);
                setStats(data.stats);
                setLinks(data.links || []);
                setWaitlist(data.waitlist || []);
                setWorkspaces(data.workspaces || []);
                setFolders(data.folders || []);
                setApiKeys(data.apiKeys || []);
                setBioPages(data.bioPages || []);
                setActiveWorkspaceRole(data.activeWorkspaceRole || null);
                setLoading(false);
            })
            .catch(() => {
                if (!active) return;
                setError(pick("Could not reach dashboard API.", "Tidak dapat menghubungi API dashboard."));
                setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [activeWorkspaceId, activeFolderId, pick, router]);

    const handleSelectWorkspace = (nextWsId) => {
        setActiveWorkspaceId(nextWsId);
        setActiveFolderId("");
    };

    const syncedSlugSet = useMemo(() => new Set(links.map((l) => l.shortLink)), [links]);
    const claimableLocalLinks = useMemo(
        () =>
            activeWorkspaceId
                ? []
                : localHistory.filter(
                      (item) =>
                          item.mode === "dynamic" &&
                          item.shortLink &&
                          item.editToken &&
                          !syncedSlugSet.has(item.shortLink),
                  ),
        [activeWorkspaceId, localHistory, syncedSlugSet],
    );

    const filteredLinks = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return links;
        return links.filter(
            (item) =>
                item.shortLink.toLowerCase().includes(q) ||
                item.longLink.toLowerCase().includes(q) ||
                (item.label || "").toLowerCase().includes(q),
        );
    }, [links, searchQuery]);

    const handleClaimLocalLinks = async () => {
        if (claimableLocalLinks.length === 0) return;
        setClaiming(true);
        try {
            const res = await fetch("/api/dashboard/claim", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    items: claimableLocalLinks.slice(0, 50).map((item) => ({
                        shortLink: item.shortLink,
                        editToken: item.editToken,
                    })),
                }),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                notify("error", data?.message || pick("Could not claim local links.", "Gagal mengklaim link lokal."));
                return;
            }
            if (Array.isArray(data?.claimedSlugs) && data.claimedSlugs.length > 0) {
                clearEditTokensByShortCodes(data.claimedSlugs);
            }
            const claimedCount = Number(data?.claimedCount || 0);
            if (claimedCount > 0) {
                notify(
                    "success",
                    pick(
                        `Synced ${claimedCount} local link(s) to your cloud account.`,
                        `${claimedCount} link lokal berhasil disinkronkan ke akun cloud Anda.`,
                    ),
                );
            } else {
                notify(
                    "error",
                    pick(
                        "No unclaimed local links were synced. They may already belong to an account or have been deleted.",
                        "Tidak ada link lokal baru yang disinkronkan. Link mungkin sudah dimiliki akun lain atau telah dihapus.",
                    ),
                );
            }
            await fetchDashboard();
        } catch {
            notify("error", pick("Network error while syncing local links.", "Kesalahan jaringan saat menyinkronkan link."));
        } finally {
            setClaiming(false);
        }
    };

    const handleToggleActive = async (item) => {
        setBusyCode(item.shortLink);
        try {
            const res = await fetch(`/api/links/${encodeURIComponent(item.shortLink)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isActive: !item.isActive }),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok || typeof data?.isActive !== "boolean") {
                notify("error", data?.message || pick("Failed to update link status.", "Gagal memperbarui status link."));
                return;
            }
            const changed = data.isActive !== item.isActive;
            setLinks((prev) => prev.map((l) => (l.shortLink === item.shortLink ? { ...l, isActive: data.isActive } : l)));
            if (changed) {
                setStats((prev) => ({
                    ...prev,
                    activeLinks: Math.max(0, prev.activeLinks + (data.isActive ? 1 : -1)),
                }));
            }
            notify("success", data.isActive ? pick("Link resumed.", "Link diaktifkan kembali.") : pick("Link paused.", "Link dijeda."));
        } catch {
            notify("error", pick("Network error updating link.", "Kesalahan jaringan saat memperbarui link."));
        } finally {
            setBusyCode("");
        }
    };

    const handleAssignFolder = async (shortLink, nextFolderId) => {
        setBusyCode(shortLink);
        try {
            const res = await fetch(`/api/links/${encodeURIComponent(shortLink)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ folderId: nextFolderId || null }),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                notify("error", data?.message || pick("Could not assign folder.", "Gagal memindahkan ke folder."));
                return;
            }
            notify("success", pick("Folder updated.", "Folder diperbarui."));
            await fetchDashboard();
        } catch {
            notify("error", pick("Network error assigning folder.", "Kesalahan jaringan saat mengatur folder."));
        } finally {
            setBusyCode("");
        }
    };

    const handleDelete = async (shortLink) => {
        setBusyCode(shortLink);
        try {
            const res = await fetch(`/api/links/${encodeURIComponent(shortLink)}`, {
                method: "DELETE",
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                notify("error", data?.message || pick("Failed to delete link.", "Gagal menghapus link."));
                return;
            }
            removeHistoryEntry(shortLink);
            setConfirmDeleteCode("");
            notify("success", pick("Link deleted permanently.", "Link berhasil dihapus permanen."));
            await fetchDashboard();
        } catch {
            notify("error", pick("Network error deleting link.", "Kesalahan jaringan saat menghapus link."));
        } finally {
            setBusyCode("");
        }
    };

    const handleCopyShortUrl = async (shortLink) => {
        try {
            const url = `${window.location.origin}/${shortLink}`;
            await navigator.clipboard.writeText(url);
            setCopiedCode(shortLink);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopiedCode(""), 2000);
        } catch {
            // ignore
        }
    };

    const handleSendVerification = async () => {
        setSendingVerify(true);
        try {
            const res = await authClient.sendVerificationEmail({
                email: userInfo.email,
                callbackURL: "/dashboard",
            });
            if (res?.error) {
                notify("error", res.error.message || pick("Could not send verification email.", "Gagal mengirim email verifikasi."));
                return;
            }
            notify(
                "success",
                userInfo.emailDeliveryConfigured
                    ? pick("Verification email sent! Check your inbox.", "Email verifikasi terkirim! Periksa kotak masuk Anda.")
                    : pick(
                          "Verification token generated. Add RESEND_API_KEY in Vercel to send emails automatically.",
                          "Token verifikasi dibuat. Tambahkan RESEND_API_KEY di Vercel agar email terkirim otomatis.",
                      ),
            );
        } catch {
            notify("error", pick("Could not trigger email verification.", "Gagal memproses verifikasi email."));
        } finally {
            setSendingVerify(false);
        }
    };

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await authClient.signOut();
            router.push("/");
            router.refresh();
        } catch {
            notify("error", pick("Could not sign out cleanly. Please try again.", "Gagal keluar akun. Silakan coba lagi."));
        } finally {
            setSigningOut(false);
        }
    };

    const planName = userInfo.plan || "free";
    const tabs = [
        { id: "links", label: pick(`Links (${stats.totalLinks})`, `Link (${stats.totalLinks})`), icon: QrCode },
        { id: "team", label: pick("Team & Folders", "Tim & Folder"), icon: Users },
        { id: "keys", label: pick("API Keys & MCP", "API Key & MCP"), icon: KeyRound },
        { id: "bio", label: pick(`Bio & Menus (${bioPages.length})`, `Bio & Menu (${bioPages.length})`), icon: UtensilsCrossed },
        { id: "billing", label: pick("Plans", "Paket"), icon: CreditCard },
        { id: "account", label: pick("Account", "Akun"), icon: User },
    ];

    return (
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
            {toast ? (
                <div
                    role={toast.type === "error" ? "alert" : "status"}
                    aria-live="polite"
                    className={`animate-toast-in fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg sm:inset-x-auto sm:right-4 sm:max-w-sm ${
                        toast.type === "error"
                            ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                            : "border-[var(--status-good)] bg-[var(--status-good-bg)] text-[var(--status-good)]"
                    }`}
                >
                    <span className="flex-1">{toast.message}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        aria-label={pick("Dismiss notification", "Tutup notifikasi")}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md hover:bg-black/10"
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            ) : null}

            {/* Dashboard Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                            {pick("Prisma Postgres Cloud Sync", "Sinkronisasi Cloud Prisma Postgres")}
                        </span>
                        <span className="inline-flex rounded-md bg-[var(--status-good-bg)] px-2.5 py-1 font-mono text-xs font-semibold uppercase text-[var(--status-good)]">
                            {pick(`${planName} plan`, `paket ${planName}`)}
                        </span>
                        {userInfo.isAdmin ? (
                            <Link
                                href="/admin/moderation"
                                className="inline-flex items-center gap-1 rounded-md bg-[var(--status-danger-bg)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--status-danger)] hover:underline"
                            >
                                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                                {pick("Admin Moderation", "Moderasi Admin")}
                            </Link>
                        ) : null}
                    </div>
                    <h1 className="mt-2 break-words font-[family-name:var(--font-display)] text-[1.9rem] leading-[1.08] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-5xl">
                        {pick(`Welcome, ${userInfo.name}`, `Selamat datang, ${userInfo.name}`)}
                    </h1>
                    <p className="mt-1 break-all text-sm text-[var(--ink-secondary)]">{userInfo.email}</p>
                </div>

                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                    <Link
                        href="/studio"
                        className="col-span-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] sm:col-span-1"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        {pick("New QR Code", "Buat QR Baru")}
                    </Link>
                    <Link
                        href="/bio"
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] sm:px-4"
                    >
                        <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                        {pick("Bio / Menu", "Bio / Menu")}
                    </Link>
                    <Link
                        href="/ai"
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--brand-accent)] hover:bg-[var(--bg-subtle)] sm:px-4"
                    >
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        QRQuick AI
                    </Link>
                </div>
            </div>

            {/* Active Workspace Switcher Bar */}
            {workspaces.length > 0 ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
                    <div className="flex items-center gap-2 text-xs">
                        <Users className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
                        <label htmlFor="dash-workspace-select" className="font-semibold text-[var(--ink-primary)]">
                            {pick("Active Scope:", "Cakupan Aktif:")}
                        </label>
                    </div>
                    <div className="flex flex-1 flex-wrap items-center gap-2 sm:flex-initial">
                        <select
                            id="dash-workspace-select"
                            value={activeWorkspaceId}
                            onChange={(e) => handleSelectWorkspace(e.target.value)}
                            className="qr-input min-h-10 py-1.5 text-xs font-semibold sm:w-64"
                        >
                            <option value="">{pick("Personal Account", "Akun Pribadi")}</option>
                            {workspaces.map((ws) => (
                                <option key={ws.id} value={ws.id}>
                                    {ws.name} ({ws.role})
                                </option>
                            ))}
                        </select>
                        {activeWorkspaceRole ? (
                            <span className="rounded bg-[var(--brand-tint)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--brand-accent)]">
                                {activeWorkspaceRole}
                            </span>
                        ) : null}
                    </div>
                </div>
            ) : null}

            {/* Dashboard Navigation Tabs (WAI-ARIA Roving Tabindex) */}
            <div
                role="tablist"
                aria-label={pick("Dashboard sections", "Bagian dashboard")}
                className="mt-5 grid w-full grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 sm:mt-6 sm:flex sm:w-auto sm:flex-wrap"
            >
                {tabs.map((tab, index) => {
                    const Icon = tab.icon;
                    const selected = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            id={`dash-tab-${tab.id}`}
                            ref={(el) => {
                                tabRefs.current[tab.id] = el;
                            }}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            aria-controls={`dash-panel-${tab.id}`}
                            tabIndex={selected ? 0 : -1}
                            onKeyDown={(e) => handleTabKeyDown(e, index)}
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors sm:justify-start sm:px-3.5 sm:text-sm ${
                                selected
                                    ? "bg-[var(--brand-solid)] text-white"
                                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            }`}
                        >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Tab 1: Cloud-Synced Links */}
            {activeTab === "links" ? (
                <div id="dash-panel-links" role="tabpanel" aria-labelledby="dash-tab-links" className="mt-6 space-y-6">
                    {/* KPI Row */}
                    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Synced Links", "Total Link")}</p>
                            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--ink-primary)] sm:text-3xl">
                                {stats.totalLinks}
                            </p>
                        </div>
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Active Links", "Link Aktif")}</p>
                            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--status-good)] sm:text-3xl">
                                {stats.activeLinks}
                            </p>
                        </div>
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Total Scans / Clicks", "Total Scan / Klik")}</p>
                            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--brand-accent)] sm:text-3xl">
                                {stats.totalClicks}
                            </p>
                        </div>
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Bio / Menu Views", "Tampilan Bio / Menu")}</p>
                            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--ink-primary)] sm:text-3xl">
                                {bioPages.reduce((sum, p) => sum + Number(p.views || 0), 0)}
                            </p>
                        </div>
                    </div>

                    {/* Campaign Folder Filter Pills */}
                    {folders.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setActiveFolderId("")}
                                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                                    !activeFolderId
                                        ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] text-[var(--brand-accent)]"
                                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                                }`}
                            >
                                <Folder className="h-3.5 w-3.5" aria-hidden="true" />
                                {pick("All Folders", "Semua Folder")}
                            </button>
                            {folders.map((folder) => (
                                <button
                                    key={folder.id}
                                    type="button"
                                    onClick={() => setActiveFolderId(folder.id)}
                                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                                        activeFolderId === folder.id
                                            ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] text-[var(--brand-accent)]"
                                            : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                                    }`}
                                >
                                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: folder.color }} />
                                    {folder.name} ({folder.linkCount})
                                </button>
                            ))}
                        </div>
                    ) : null}

                    {/* Claim Local Browser Links Banner */}
                    {claimableLocalLinks.length > 0 ? (
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--brand-solid)] bg-[var(--brand-tint)] p-4">
                            <div className="flex items-start gap-3">
                                <CloudUpload className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                                <div>
                                    <p className="text-sm font-bold text-[var(--ink-primary)]">
                                        {pick(
                                            `Found ${claimableLocalLinks.length} local dynamic link(s) on this browser`,
                                            `Ditemukan ${claimableLocalLinks.length} link dinamis lokal di browser ini`,
                                        )}
                                    </p>
                                    <p className="text-xs text-[var(--ink-secondary)]">
                                        {pick(
                                            "Import them into your QRQuick account so you can manage them from any device.",
                                            "Pindahkan ke akun QRQuick Anda agar bisa dikelola dari perangkat mana saja.",
                                        )}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={claiming}
                                onClick={handleClaimLocalLinks}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                            >
                                {claiming ? (
                                    <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                    <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                {claiming ? pick("Syncing...", "Menyinkronkan...") : pick("Sync to Account", "Sinkronkan ke Akun")}
                            </button>
                        </div>
                    ) : null}

                    {/* Search & Refresh Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="relative min-w-0 flex-1 sm:max-w-sm">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" aria-hidden="true" />
                            <label htmlFor="dash-search" className="sr-only">
                                {pick("Filter links", "Saring link")}
                            </label>
                            <input
                                id="dash-search"
                                type="search"
                                className="qr-input pl-9 text-sm"
                                placeholder={pick("Search slug, label, or URL...", "Cari alias, label, atau URL...")}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        <button
                            type="button"
                            disabled={loading}
                            onClick={() => fetchDashboard()}
                            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
                            {pick("Refresh", "Segarkan")}
                        </button>
                    </div>

                    {error ? (
                        <div
                            role="alert"
                            className="rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
                        >
                            {error}
                        </div>
                    ) : null}

                    {loading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map((n) => (
                                <div
                                    key={n}
                                    className="h-20 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                                />
                            ))}
                        </div>
                    ) : filteredLinks.length === 0 ? (
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                            <QrCode className="mx-auto h-10 w-10 text-[var(--ink-secondary)]" aria-hidden="true" />
                            <h2 className="mt-3 text-base font-bold text-[var(--ink-primary)]">
                                {links.length === 0
                                    ? pick("No cloud-synced links yet", "Belum ada link tersinkronisasi")
                                    : pick("No links match your search", "Tidak ada link yang cocok")}
                            </h2>
                            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                                {pick(
                                    "Any dynamic QR code, short link, or dynamic bulk batch you create while signed in automatically appears here.",
                                    "Setiap QR dinamis, short link, atau batch dinamis yang Anda buat saat login otomatis muncul di sini.",
                                )}
                            </p>
                            <div className="mt-5 flex flex-wrap justify-center gap-3">
                                <Link
                                    href="/shorten"
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                >
                                    <Link2 className="h-4 w-4" aria-hidden="true" />
                                    {pick("Create Short Link", "Buat Short Link")}
                                </Link>
                                <Link
                                    href="/bulk"
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                >
                                    <QrCode className="h-4 w-4" aria-hidden="true" />
                                    {pick("Open Bulk Dynamic QR", "Buka QR Massal Dinamis")}
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredLinks.map((item) => (
                                <article
                                    key={item.id}
                                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5"
                                >
                                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <a
                                                    href={`/${item.shortLink}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 font-mono text-base font-bold text-[var(--brand-accent)] hover:underline"
                                                >
                                                    /{item.shortLink}
                                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                                </a>
                                                <span
                                                    className={`rounded px-2 py-0.5 text-xs font-semibold ${
                                                        item.isActive
                                                            ? "bg-[var(--status-good-bg)] text-[var(--status-good)]"
                                                            : "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                                                    }`}
                                                >
                                                    {item.isActive ? pick("Active", "Aktif") : pick("Paused", "Dijeda")}
                                                </span>
                                                {item.folder ? (
                                                    <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                                                        <span
                                                            className="h-2 w-2 rounded-full"
                                                            style={{ backgroundColor: item.folder.color }}
                                                        />
                                                        {item.folder.name}
                                                    </span>
                                                ) : null}
                                                {item.label ? (
                                                    <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                                                        {item.label}
                                                    </span>
                                                ) : null}
                                                {item.hasPassword ? (
                                                    <span className="inline-flex items-center gap-1 rounded bg-[var(--brand-tint)] px-2 py-0.5 text-xs font-medium text-[var(--brand-accent)]">
                                                        <Lock className="h-3 w-3" aria-hidden="true" />
                                                        {pick("Password", "Sandi")}
                                                    </span>
                                                ) : null}
                                                {item.iosUrl || item.androidUrl ? (
                                                    <span className="inline-flex items-center gap-1 rounded bg-[var(--status-good-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-good)]">
                                                        <Smartphone className="h-3 w-3" aria-hidden="true" />
                                                        {pick("OS Routing", "Routing OS")}
                                                    </span>
                                                ) : null}
                                            </div>
                                            <p className="truncate text-xs text-[var(--ink-secondary)]">{item.longLink}</p>
                                            <p className="font-mono text-[11px] tabular-nums text-[var(--ink-secondary)]">
                                                {item.clicks} {pick("scans", "scan")}
                                                {item.maxClicks
                                                    ? ` / ${pick(`max ${item.maxClicks}`, `maks ${item.maxClicks}`)}`
                                                    : ""}
                                                {" · "}
                                                {new Date(item.createdAt).toLocaleDateString(lang === "id" ? "id-ID" : "en-US")}
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                                            {folders.length > 0 && canMutateScope ? (
                                                <select
                                                    aria-label={pick(`Folder for /${item.shortLink}`, `Folder untuk /${item.shortLink}`)}
                                                    disabled={busyCode === item.shortLink}
                                                    value={item.folderId || ""}
                                                    onChange={(e) => handleAssignFolder(item.shortLink, e.target.value)}
                                                    className="col-span-2 min-h-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--ink-primary)] sm:col-span-1"
                                                >
                                                    <option value="">{pick("No folder", "Tanpa folder")}</option>
                                                    {folders.map((f) => (
                                                        <option key={f.id} value={f.id}>
                                                            {f.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : null}

                                            <button
                                                type="button"
                                                onClick={() => handleCopyShortUrl(item.shortLink)}
                                                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                                            >
                                                {copiedCode === item.shortLink ? (
                                                    <Check className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                                                ) : (
                                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                                )}
                                                {copiedCode === item.shortLink ? pick("Copied", "Disalin") : pick("Copy", "Salin")}
                                            </button>

                                            <Link
                                                href={`/track?code=${encodeURIComponent(item.shortLink)}`}
                                                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--brand-solid)] hover:text-[var(--brand-accent)]"
                                            >
                                                <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                                <span className="truncate">{pick("Analytics", "Analitik")}</span>
                                            </Link>

                                            {canMutateScope ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={busyCode === item.shortLink}
                                                        onClick={() => handleToggleActive(item)}
                                                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-45"
                                                    >
                                                        {item.isActive ? (
                                                            <>
                                                                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                                                                {pick("Pause", "Jeda")}
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                                                {pick("Resume", "Aktifkan")}
                                                            </>
                                                        )}
                                                    </button>

                                                    {confirmDeleteCode === item.shortLink ? (
                                                        <div className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-2.5 py-1 sm:col-span-1">
                                                            <button
                                                                type="button"
                                                                disabled={busyCode === item.shortLink}
                                                                onClick={() => handleDelete(item.shortLink)}
                                                                className="inline-flex min-h-10 items-center rounded bg-[var(--status-danger-solid)] px-3 text-xs font-semibold text-white hover:bg-[var(--status-danger-solid-hover)] disabled:opacity-45"
                                                            >
                                                                {pick("Confirm", "Yakin Hapus")}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setConfirmDeleteCode("")}
                                                                className="inline-flex min-h-10 items-center rounded px-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                                            >
                                                                {pick("Cancel", "Batal")}
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            aria-label={pick(`Delete /${item.shortLink}`, `Hapus /${item.shortLink}`)}
                                                            onClick={() => setConfirmDeleteCode(item.shortLink)}
                                                            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--status-danger)] hover:text-[var(--status-danger)] sm:w-11"
                                                        >
                                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                            <span className="sm:hidden">{pick("Delete", "Hapus")}</span>
                                                        </button>
                                                    )}
                                                </>
                                            ) : null}
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            ) : null}

            {/* Tab 2: Team Workspaces & Campaign Folders */}
            {activeTab === "team" ? (
                <div id="dash-panel-team" role="tabpanel" aria-labelledby="dash-tab-team" className="mt-6">
                    <TeamWorkspacesPanel
                        workspaces={workspaces}
                        folders={folders}
                        activeWorkspaceId={activeWorkspaceId}
                        onSelectWorkspace={handleSelectWorkspace}
                        onRefreshDashboard={fetchDashboard}
                        onNotify={notify}
                    />
                </div>
            ) : null}

            {/* Tab 3: Scoped API Keys & Hosted MCP */}
            {activeTab === "keys" ? (
                <div id="dash-panel-keys" role="tabpanel" aria-labelledby="dash-tab-keys" className="mt-6">
                    <ApiKeysMcpPanel
                        apiKeys={apiKeys}
                        workspaces={workspaces}
                        onRefreshDashboard={() => fetchDashboard()}
                        onNotify={notify}
                    />
                </div>
            ) : null}

            {/* Tab 4: Link-in-Bio & Digital Menus */}
            {activeTab === "bio" ? (
                <div id="dash-panel-bio" role="tabpanel" aria-labelledby="dash-tab-bio" className="mt-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                        <div>
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                {pick("Your Bio Hubs & Digital QR Menus", "Halaman Bio & Menu Digital QR Anda")}
                            </h2>
                            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                                {pick(
                                    "Mobile micro-pages hosted at /u/your-handle with instant printable QR codes.",
                                    "Halaman mikro seluler di /u/nama-anda lengkap dengan QR Code siap cetak otomatis.",
                                )}
                            </p>
                        </div>
                        <Link
                            href="/bio"
                            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            {pick("Open Bio / Menu Builder", "Buka Pembuat Bio / Menu")}
                        </Link>
                    </div>

                    {bioPages.length === 0 ? (
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-10 text-center">
                            <UtensilsCrossed className="mx-auto h-9 w-9 text-[var(--ink-secondary)]" aria-hidden="true" />
                            <p className="mt-3 text-sm font-bold text-[var(--ink-primary)]">
                                {pick("No bio or digital menu pages yet", "Belum ada halaman bio atau menu digital")}
                            </p>
                            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                                {pick(
                                    "Create a table menu for your cafe or a link-in-bio page in under a minute.",
                                    "Buat menu meja kafe atau halaman link-in-bio dalam waktu kurang dari satu menit.",
                                )}
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {bioPages.map((p) => (
                                <article
                                    key={p.id}
                                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="rounded bg-[var(--brand-tint)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[var(--brand-accent)]">
                                            {p.mode === "menu" ? pick("Menu", "Menu") : "Bio"}
                                        </span>
                                        <span className="font-mono text-xs text-[var(--ink-secondary)]">
                                            {p.views} {pick("views", "dilihat")}
                                        </span>
                                    </div>
                                    <h3 className="mt-2.5 truncate text-base font-bold text-[var(--ink-primary)]">{p.title}</h3>
                                    <p className="mt-0.5 font-mono text-xs text-[var(--brand-accent)]">/u/{p.slug}</p>
                                    <div className="mt-4 flex gap-2">
                                        <a
                                            href={`/u/${p.slug}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-3 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                        >
                                            {pick("Open Live", "Buka Halaman")}
                                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                        </a>
                                        <Link
                                            href="/bio"
                                            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                        >
                                            {pick("Edit", "Edit")}
                                        </Link>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            ) : null}

            {/* Tab 5: Plans & Billing (Honest Payment Unavailable Notice + Waitlist) */}
            {activeTab === "billing" ? (
                <div id="dash-panel-billing" role="tabpanel" aria-labelledby="dash-tab-billing" className="mt-6">
                    <PlanUpgradeCard
                        user={userInfo}
                        existingWaitlist={waitlist}
                        onWaitlistJoined={(entry) => {
                            if (entry) {
                                setWaitlist((prev) => [entry, ...prev.filter((w) => w.id !== entry.id)]);
                            }
                            notify(
                                "success",
                                pick("Added to early-access notification list.", "Berhasil masuk daftar notifikasi akses awal."),
                            );
                        }}
                    />
                </div>
            ) : null}

            {/* Tab 6: Account & Security */}
            {activeTab === "account" ? (
                <div
                    id="dash-panel-account"
                    role="tabpanel"
                    aria-labelledby="dash-tab-account"
                    className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2"
                >
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Profile & Verification", "Profil & Verifikasi")}
                        </h2>
                        <dl className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
                            <div className="flex justify-between gap-3 py-2.5">
                                <dt className="text-[var(--ink-secondary)]">{pick("Name", "Nama")}</dt>
                                <dd className="font-semibold text-[var(--ink-primary)]">{userInfo.name}</dd>
                            </div>
                            <div className="flex justify-between gap-3 py-2.5">
                                <dt className="text-[var(--ink-secondary)]">Email</dt>
                                <dd className="break-all font-mono text-xs font-medium text-[var(--ink-primary)]">
                                    {userInfo.email}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-3 py-2.5">
                                <dt className="text-[var(--ink-secondary)]">{pick("Email Status", "Status Email")}</dt>
                                <dd>
                                    {userInfo.emailVerified ? (
                                        <span className="inline-flex items-center gap-1 rounded bg-[var(--status-good-bg)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--status-good)]">
                                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                            {pick("Verified", "Terverifikasi")}
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 rounded bg-[var(--status-warn-bg)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--status-warn)]">
                                            {pick("Unverified", "Belum Verifikasi")}
                                        </span>
                                    )}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-3 py-2.5">
                                <dt className="text-[var(--ink-secondary)]">{pick("Active Plan", "Paket Aktif")}</dt>
                                <dd className="font-mono text-xs font-bold uppercase text-[var(--status-good)]">{planName}</dd>
                            </div>
                            <div className="flex justify-between gap-3 py-2.5">
                                <dt className="text-[var(--ink-secondary)]">{pick("Payment Status", "Status Pembayaran")}</dt>
                                <dd className="text-xs font-medium text-[var(--status-warn)]">
                                    {pick("Checkout not yet available", "Pembayaran belum tersedia")}
                                </dd>
                            </div>
                        </dl>

                        <div className="mt-5 flex flex-wrap gap-2.5">
                            {!userInfo.emailVerified ? (
                                <button
                                    type="button"
                                    disabled={sendingVerify}
                                    onClick={handleSendVerification}
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                                >
                                    {sendingVerify ? (
                                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Mail className="h-4 w-4" aria-hidden="true" />
                                    )}
                                    {pick("Send Verification Email", "Kirim Email Verifikasi")}
                                </button>
                            ) : null}

                            <Link
                                href="/forgot-password"
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                <Lock className="h-4 w-4" aria-hidden="true" />
                                {pick("Reset Password", "Reset Kata Sandi")}
                            </Link>

                            <button
                                type="button"
                                disabled={signingOut}
                                onClick={handleSignOut}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--status-danger)] px-4 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] disabled:opacity-50"
                            >
                                {signingOut ? (
                                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <LogOut className="h-4 w-4" aria-hidden="true" />
                                )}
                                {signingOut ? pick("Signing out...", "Keluar...") : pick("Sign Out", "Keluar Akun")}
                            </button>
                        </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                        <ShieldCheck className="h-6 w-6 text-[var(--status-good)]" aria-hidden="true" />
                        <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Security, Quotas & Governance", "Keamanan, Kuota & Tata Kelola")}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                            {pick(
                                "Your sessions, team workspaces, SHA-256 scoped API keys, distributed rate limits, and abuse audit logs run on Prisma Postgres with HTTP-only cookies and automated anti-phishing URL screening.",
                                "Sesi login, workspace tim, API key SHA-256 ber-scope, rate limit terdistribusi, dan log audit moderasi berjalan di Prisma Postgres dengan cookie HTTP-only serta penyaringan URL anti-phishing otomatis.",
                            )}
                        </p>
                        <div className="mt-4 flex flex-wrap items-center gap-4">
                            <Link
                                href="/security"
                                className="text-sm font-semibold text-[var(--brand-accent)] hover:underline"
                            >
                                {pick("Security Architecture ->", "Arsitektur Keamanan ->")}
                            </Link>
                            {userInfo.isAdmin ? (
                                <Link
                                    href="/admin/moderation"
                                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--status-danger)] hover:underline"
                                >
                                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                                    {pick("Open Admin Moderation ->", "Buka Moderasi Admin ->")}
                                </Link>
                            ) : null}
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
