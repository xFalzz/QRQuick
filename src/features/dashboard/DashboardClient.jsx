"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    BarChart3,
    Check,
    CloudUpload,
    Copy,
    CreditCard,
    ExternalLink,
    Link2,
    Lock,
    LogOut,
    Pause,
    Play,
    Plus,
    QrCode,
    RefreshCw,
    Search,
    ShieldCheck,
    Smartphone,
    Sparkles,
    Trash2,
    User,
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

const EMPTY_HISTORY = [];

export default function DashboardClient({ initialUser }) {
    const router = useRouter();
    const { lang, pick } = useLang();

    const [activeTab, setActiveTab] = useState("links");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [stats, setStats] = useState({ totalLinks: 0, activeLinks: 0, totalClicks: 0, protectedLinks: 0 });
    const [links, setLinks] = useState([]);
    const [waitlist, setWaitlist] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [copiedCode, setCopiedCode] = useState("");
    const [confirmDeleteCode, setConfirmDeleteCode] = useState("");
    const [busyCode, setBusyCode] = useState("");
    const [claiming, setClaiming] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const [toast, setToast] = useState(null);

    const copyTimerRef = useRef(null);
    const tabRefs = useRef({});
    const tabIds = ["links", "billing", "account"];

    const localHistory = useSyncExternalStore(subscribeHistory, loadHistory, () => EMPTY_HISTORY);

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
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    const fetchDashboard = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/dashboard/links", {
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
            setStats(data.stats);
            setLinks(data.links || []);
            setWaitlist(data.waitlist || []);
        } catch {
            setError(pick("Network error loading dashboard.", "Kesalahan jaringan saat memuat dashboard."));
        } finally {
            setLoading(false);
        }
    }, [pick, router]);

    useEffect(() => {
        let active = true;
        fetch("/api/dashboard/links", { signal: AbortSignal.timeout(10_000) })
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
                setStats(data.stats);
                setLinks(data.links || []);
                setWaitlist(data.waitlist || []);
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
    }, [pick, router]);

    // Identify local browser dynamic links not yet inside user's cloud account
    const syncedSlugSet = useMemo(() => new Set(links.map((l) => l.shortLink)), [links]);
    const claimableLocalLinks = useMemo(
        () =>
            localHistory.filter(
                (item) =>
                    item.mode === "dynamic" &&
                    item.shortLink &&
                    item.editToken &&
                    !syncedSlugSet.has(item.shortLink),
            ),
        [localHistory, syncedSlugSet],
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
            // Also purge from browser history so deleted links never spawn a stale claim banner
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

    const planName = initialUser.plan || "free";
    const tabs = [
        { id: "links", label: pick(`Synced Links (${stats.totalLinks})`, `Link Tersinkron (${stats.totalLinks})`), icon: QrCode },
        { id: "billing", label: pick("Plans & Billing", "Paket & Pembayaran"), icon: CreditCard },
        { id: "account", label: pick("Account & Security", "Akun & Keamanan"), icon: User },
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
                    </div>
                    <h1 className="mt-2 break-words font-[family-name:var(--font-display)] text-[1.9rem] leading-[1.08] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-5xl">
                        {pick(`Welcome, ${initialUser.name}`, `Selamat datang, ${initialUser.name}`)}
                    </h1>
                    <p className="mt-1 break-all text-sm text-[var(--ink-secondary)]">{initialUser.email}</p>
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
                        href="/shorten"
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] sm:px-4"
                    >
                        <Link2 className="h-4 w-4" aria-hidden="true" />
                        {pick("Shorten Link", "Perpendek Link")}
                    </Link>
                    <Link
                        href="/ai"
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--brand-accent)] hover:bg-[var(--bg-subtle)] sm:px-4"
                    >
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        {pick("QRQuick AI", "QRQuick AI")}
                    </Link>
                </div>
            </div>

            {/* Dashboard Navigation Tabs (WAI-ARIA Roving Tabindex) */}
            <div
                role="tablist"
                aria-label={pick("Dashboard sections", "Bagian dashboard")}
                className="mt-6 grid w-full grid-cols-1 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 sm:mt-7 sm:inline-flex sm:w-auto sm:flex-wrap"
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
                            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors sm:justify-start ${
                                selected
                                    ? "bg-[var(--brand-solid)] text-white"
                                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            }`}
                        >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Tab 1: Cloud-Synced Links */}
            {activeTab === "links" ? (
                <div
                    id="dash-panel-links"
                    role="tabpanel"
                    aria-labelledby="dash-tab-links"
                    className="mt-6 space-y-6"
                >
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
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">{pick("Current Plan", "Paket Saat Ini")}</p>
                            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1.5">
                                <p className="font-mono text-xl font-bold uppercase text-[var(--ink-primary)] sm:text-2xl">
                                    {planName}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("billing")}
                                    className="text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                                >
                                    {pick("Upgrade info", "Info Pro")}
                                </button>
                            </div>
                        </div>
                    </div>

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
                            onClick={fetchDashboard}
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
                                    "Any dynamic QR code or short link you create while signed in automatically appears here.",
                                    "Setiap QR dinamis atau short link yang Anda buat saat login otomatis muncul di sini.",
                                )}
                            </p>
                            <div className="mt-5 flex flex-wrap justify-center gap-3">
                                <Link
                                    href="/shorten"
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                                >
                                    <Link2 className="h-4 w-4" aria-hidden="true" />
                                    {pick("Create Your First Short Link", "Buat Short Link Pertama")}
                                </Link>
                                <Link
                                    href="/studio?mode=dynamic"
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                                >
                                    <QrCode className="h-4 w-4" aria-hidden="true" />
                                    {pick("Open Dynamic QR Studio", "Buka QR Studio Dinamis")}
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
                                                <span className="truncate">{pick("Analytics & Edit", "Analitik & Edit")}</span>
                                            </Link>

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
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            ) : null}

            {/* Tab 2: Plans & Billing (Explicit Payment Unavailable Notice + Waitlist) */}
            {activeTab === "billing" ? (
                <div
                    id="dash-panel-billing"
                    role="tabpanel"
                    aria-labelledby="dash-tab-billing"
                    className="mt-6"
                >
                    <PlanUpgradeCard
                        user={initialUser}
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

            {/* Tab 3: Account & Security */}
            {activeTab === "account" ? (
                <div
                    id="dash-panel-account"
                    role="tabpanel"
                    aria-labelledby="dash-tab-account"
                    className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2"
                >
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Profile & Plan", "Profil & Paket")}
                        </h2>
                        <dl className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
                            <div className="flex justify-between gap-3 py-2.5">
                                <dt className="text-[var(--ink-secondary)]">{pick("Name", "Nama")}</dt>
                                <dd className="font-semibold text-[var(--ink-primary)]">{initialUser.name}</dd>
                            </div>
                            <div className="flex justify-between gap-3 py-2.5">
                                <dt className="text-[var(--ink-secondary)]">Email</dt>
                                <dd className="break-all font-mono text-xs font-medium text-[var(--ink-primary)]">
                                    {initialUser.email}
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

                        <button
                            type="button"
                            disabled={signingOut}
                            onClick={handleSignOut}
                            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--status-danger)] px-4 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] disabled:opacity-50"
                        >
                            {signingOut ? (
                                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <LogOut className="h-4 w-4" aria-hidden="true" />
                            )}
                            {signingOut ? pick("Signing out...", "Keluar...") : pick("Sign Out", "Keluar Akun")}
                        </button>
                    </div>

                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                        <ShieldCheck className="h-6 w-6 text-[var(--status-good)]" aria-hidden="true" />
                        <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Storage & Security", "Penyimpanan & Keamanan")}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                            {pick(
                                "Your account, sessions, and synced dynamic links are stored inside QRQuick's Prisma Postgres database with HTTP-only session cookies, salted password hashing, and server-verified ownership checks on every edit or delete.",
                                "Akun, sesi login, dan link dinamis Anda tersimpan di database Prisma Postgres QRQuick menggunakan cookie sesi HTTP-only, hashing sandi terenkripsi, dan verifikasi kepemilikan server pada setiap perubahan atau penghapusan.",
                            )}
                        </p>
                        <Link
                            href="/security"
                            className="mt-4 inline-block text-sm font-semibold text-[var(--brand-accent)] hover:underline"
                        >
                            {pick("Read full Security Architecture ->", "Baca Arsitektur Keamanan Lengkap ->")}
                        </Link>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
