"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
    ArrowUpRight,
    CheckCircle2,
    Download,
    ExternalLink,
    Link2,
    Lock,
    Plus,
    QrCode,
    RefreshCw,
    Save,
    Sparkles,
    Trash2,
    UtensilsCrossed,
} from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { authClient } from "@/lib/auth-client";
import { BIO_THEMES, getBioTheme } from "@/lib/bio-schemas";
import { safeReadJson, triggerBlobDownload } from "@/lib/utils";

const STARTER_BIO = {
    mode: "bio",
    slug: "studio-demo",
    title: "Kopi Nusantara Roastery",
    subtitle: "Specialty Indonesian single-origin beans, daily brews, and wholesale orders.",
    badge: "Open Daily 08:00 - 22:00",
    theme: "print-proof",
    accentColor: "#1D4ED8",
    isPublished: true,
    items: [
        {
            id: "b1",
            title: "Order via WhatsApp",
            description: "Fast delivery across Jakarta",
            url: "https://wa.me/6281234567890",
            price: "",
            category: "",
            highlight: true,
        },
        {
            id: "b2",
            title: "Instagram @kopinusantara",
            description: "Behind-the-scenes roasting notes",
            url: "https://instagram.com",
            price: "",
            category: "",
            highlight: false,
        },
        {
            id: "b3",
            title: "Google Maps Location",
            description: "Jl. Senopati No. 18, South Jakarta",
            url: "https://maps.google.com",
            price: "",
            category: "",
            highlight: false,
        },
    ],
};

const STARTER_MENU = {
    mode: "menu",
    slug: "kopi-menu-demo",
    title: "Kopi Nusantara Menu",
    subtitle: "Scan at your table to browse fresh brews and artisan pastries.",
    badge: "Table Digital Menu",
    theme: "espresso",
    accentColor: "#9A3412",
    isPublished: true,
    items: [
        {
            id: "m1",
            title: "Es Kopi Susu Gula Aren",
            description: "Double ristretto, organic palm sugar, creamy oat or dairy milk.",
            url: "",
            price: "Rp 28.000",
            category: "Signature Coffee",
            highlight: true,
        },
        {
            id: "m2",
            title: "V60 Gayo Wine Pour Over",
            description: "Fruity Aceh Gayo single-origin brewed to order.",
            url: "",
            price: "Rp 36.000",
            category: "Signature Coffee",
            highlight: false,
        },
        {
            id: "m3",
            title: "Almond Butter Croissant",
            description: "Baked fresh every morning with toasted sliced almonds.",
            url: "",
            price: "Rp 32.000",
            category: "Bakery & Pastry",
            highlight: false,
        },
    ],
};

export default function BioBuilderWorkspace() {
    const { lang, pick } = useLang();
    const { data: session } = authClient.useSession();
    const isSignedIn = Boolean(session?.user?.id);

    const [savedPages, setSavedPages] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(STARTER_BIO);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [statusMsg, setStatusMsg] = useState(null);

    const qrMountRef = useRef(null);
    const origin = useSyncExternalStore(
        () => () => {},
        () => window.location.origin,
        () => "https://qrquicks.vercel.app",
    );

    const fetchSavedPages = useCallback(async () => {
        if (!isSignedIn) return;
        try {
            const res = await fetch("/api/bio", { signal: AbortSignal.timeout(8_000) });
            const data = await safeReadJson(res);
            if (res.ok && Array.isArray(data?.pages)) {
                setSavedPages(data.pages);
            }
        } catch {
            // ignore
        }
    }, [isSignedIn]);

    useEffect(() => {
        if (!isSignedIn) return;
        let active = true;
        fetch("/api/bio", { signal: AbortSignal.timeout(8_000) })
            .then(async (res) => {
                const data = await safeReadJson(res);
                if (active && res.ok && Array.isArray(data?.pages)) {
                    setSavedPages(data.pages);
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [isSignedIn]);

    const cleanSlug = useMemo(
        () =>
            String(form.slug || "")
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9-_]+/g, "-")
                .replace(/^-+|-+$/g, "")
                .slice(0, 40) || "my-page",
        [form.slug],
    );

    const publicUrl = `${origin}/u/${cleanSlug}`;
    const theme = getBioTheme(form.theme);

    // Render live scannable QR code pointing to /u/<slug> (saveAsBlob: false for strict CSP)
    useEffect(() => {
        let cancelled = false;
        import("qr-code-styling")
            .then(({ default: QRCodeStyling }) => {
                if (cancelled || !qrMountRef.current) return;
                const qr = new QRCodeStyling({
                    width: 176,
                    height: 176,
                    type: "canvas",
                    data: publicUrl,
                    margin: 8,
                    qrOptions: { errorCorrectionLevel: "M" },
                    dotsOptions: { color: "#141413", type: "rounded" },
                    cornersSquareOptions: { color: form.accentColor || "#1D4ED8", type: "extra-rounded" },
                    cornersDotOptions: { color: "#141413", type: "dot" },
                    backgroundOptions: { color: "#FFFFFF" },
                    imageOptions: { saveAsBlob: false },
                });
                const host = document.createElement("div");
                qr.append(host);
                setTimeout(() => {
                    if (cancelled || !qrMountRef.current) return;
                    qrMountRef.current.replaceChildren(...Array.from(host.childNodes));
                }, 40);
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [publicUrl, form.accentColor]);

    const handleDownloadQr = async (ext) => {
        const { default: QRCodeStyling } = await import("qr-code-styling");
        const qr = new QRCodeStyling({
            width: 1024,
            height: 1024,
            type: ext === "svg" ? "svg" : "canvas",
            data: publicUrl,
            margin: 40,
            qrOptions: { errorCorrectionLevel: "M" },
            dotsOptions: { color: "#141413", type: "rounded" },
            cornersSquareOptions: { color: form.accentColor || "#1D4ED8", type: "extra-rounded" },
            cornersDotOptions: { color: "#141413", type: "dot" },
            backgroundOptions: { color: "#FFFFFF" },
            imageOptions: { saveAsBlob: false },
        });
        const blob = await qr.getRawData(ext);
        if (blob) {
            triggerBlobDownload(blob, `qrquick-u-${cleanSlug}.${ext}`);
        }
    };

    const handleAddItem = () => {
        if (form.items.length >= 30) return;
        setForm((prev) => ({
            ...prev,
            items: [
                ...prev.items,
                {
                    id: `item-${Date.now()}`,
                    title: prev.mode === "menu" ? "New Menu Item" : "New Link",
                    description: "",
                    url: "",
                    price: prev.mode === "menu" ? "Rp 25.000" : "",
                    category: prev.mode === "menu" ? "Main Menu" : "",
                    highlight: false,
                },
            ],
        }));
    };

    const handleUpdateItem = (id, patch) => {
        setForm((prev) => ({
            ...prev,
            items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        }));
    };

    const handleRemoveItem = (id) => {
        setForm((prev) => ({
            ...prev,
            items: prev.items.filter((item) => item.id !== id),
        }));
    };

    const handleSave = async () => {
        if (!isSignedIn) return;
        setSaving(true);
        setError(null);
        setStatusMsg(null);

        try {
            const url = editingId ? `/api/bio/${encodeURIComponent(editingId)}` : "/api/bio";
            const method = editingId ? "PATCH" : "POST";
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...form,
                    slug: cleanSlug,
                }),
                signal: AbortSignal.timeout(12_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                setError(data?.message || pick("Could not publish page.", "Gagal menerbitkan halaman."));
                return;
            }
            setEditingId(data.page.id);
            setForm((prev) => ({ ...prev, slug: data.page.slug }));
            setStatusMsg(
                pick(
                    `Published live at /u/${data.page.slug}! Your QR code is ready to print.`,
                    `Berhasil terbit di /u/${data.page.slug}! QR Code Anda siap dicetak.`,
                ),
            );
            await fetchSavedPages();
        } catch {
            setError(pick("Network error publishing page.", "Kesalahan jaringan saat menerbitkan halaman."));
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePage = async (id) => {
        try {
            const res = await fetch(`/api/bio/${encodeURIComponent(id)}`, { method: "DELETE" });
            if (res.ok) {
                if (editingId === id) {
                    setEditingId(null);
                    setForm(STARTER_BIO);
                }
                await fetchSavedPages();
            }
        } catch {
            // ignore
        }
    };

    const loadSavedPage = (page) => {
        setEditingId(page.id);
        setError(null);
        setStatusMsg(null);
        setForm({
            mode: page.mode || "bio",
            slug: page.slug,
            title: page.title,
            subtitle: page.subtitle || "",
            badge: page.badge || "",
            theme: page.theme || "print-proof",
            accentColor: page.accentColor || "#1D4ED8",
            isPublished: Boolean(page.isPublished),
            items: Array.isArray(page.items) ? page.items : [],
        });
    };

    return (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            {/* Left Editor */}
            <div className="min-w-0 space-y-5">
                {/* Saved pages strip for logged-in users */}
                {isSignedIn && savedPages.length > 0 ? (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                                {pick("Your Published Pages", "Halaman Terbit Anda")}
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setEditingId(null);
                                    setStatusMsg(null);
                                    setForm({
                                        ...(form.mode === "menu" ? STARTER_MENU : STARTER_BIO),
                                        slug: `page-${Math.random().toString(36).slice(2, 6)}`,
                                    });
                                }}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                {pick("New Page", "Halaman Baru")}
                            </button>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                            {savedPages.map((p) => (
                                <div
                                    key={p.id}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${
                                        editingId === p.id
                                            ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] font-semibold text-[var(--brand-accent)]"
                                            : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
                                    }`}
                                >
                                    <button type="button" onClick={() => loadSavedPage(p)} className="hover:underline">
                                        /u/{p.slug} ({p.views})
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={pick(`Delete /u/${p.slug}`, `Hapus /u/${p.slug}`)}
                                        onClick={() => handleDeletePage(p.id)}
                                        className="ml-1 text-[var(--ink-secondary)] hover:text-[var(--status-danger)]"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                {/* Mode & Identity */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("1. Page Format & Brand Identity", "1. Format Halaman & Identitas")}
                        </h2>
                        <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
                            <button
                                type="button"
                                onClick={() => setForm((prev) => ({ ...prev, mode: "bio" }))}
                                className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                                    form.mode === "bio"
                                        ? "bg-[var(--brand-solid)] text-white"
                                        : "text-[var(--ink-secondary)]"
                                }`}
                            >
                                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                                {pick("Link-in-Bio", "Link-in-Bio")}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!editingId && form === STARTER_BIO) {
                                        setForm(STARTER_MENU);
                                    } else {
                                        setForm((prev) => ({ ...prev, mode: "menu" }));
                                    }
                                }}
                                className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                                    form.mode === "menu"
                                        ? "bg-[var(--brand-solid)] text-white"
                                        : "text-[var(--ink-secondary)]"
                                }`}
                            >
                                <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
                                {pick("Digital Menu", "Menu Digital")}
                            </button>
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1">
                            <label htmlFor="bio-slug" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Public URL Handle (/u/...)", "Handle URL Publik (/u/...)")}
                            </label>
                            <input
                                id="bio-slug"
                                type="text"
                                className="qr-input font-mono text-sm"
                                value={form.slug}
                                onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                                placeholder="kopi-senopati"
                            />
                        </div>
                        <div className="space-y-1">
                            <label htmlFor="bio-badge" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Header Badge (optional)", "Label Atas (opsional)")}
                            </label>
                            <input
                                id="bio-badge"
                                type="text"
                                maxLength={48}
                                className="qr-input text-sm"
                                value={form.badge}
                                onChange={(e) => setForm((prev) => ({ ...prev, badge: e.target.value }))}
                                placeholder={pick("Open Daily 08:00 - 22:00", "Buka Setiap Hari 08:00 - 22:00")}
                            />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                            <label htmlFor="bio-title" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Business or Creator Title", "Nama Bisnis atau Kreator")}
                            </label>
                            <input
                                id="bio-title"
                                type="text"
                                maxLength={100}
                                className="qr-input text-sm"
                                value={form.title}
                                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                            <label htmlFor="bio-subtitle" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Short Bio / Description", "Deskripsi Singkat")}
                            </label>
                            <input
                                id="bio-subtitle"
                                type="text"
                                maxLength={240}
                                className="qr-input text-sm"
                                value={form.subtitle}
                                onChange={(e) => setForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                            />
                        </div>
                    </div>

                    {/* Theme & Accent */}
                    <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-[1fr_auto]">
                        <div className="space-y-1.5">
                            <span className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Page Theme", "Tema Halaman")}
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {Object.values(BIO_THEMES).map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() =>
                                            setForm((prev) => ({
                                                ...prev,
                                                theme: t.id,
                                                accentColor: t.accent,
                                            }))
                                        }
                                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                                            form.theme === t.id
                                                ? "border-[var(--brand-solid)] bg-[var(--brand-tint)] text-[var(--brand-accent)]"
                                                : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
                                        }`}
                                    >
                                        <span
                                            className="h-3 w-3 rounded-full border border-black/15"
                                            style={{ backgroundColor: t.accent }}
                                        />
                                        {lang === "id" ? t.labelId : t.labelEn}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="bio-accent" className="block text-xs font-medium text-[var(--ink-primary)]">
                                {pick("Accent", "Aksen")}
                            </label>
                            <input
                                id="bio-accent"
                                type="color"
                                value={form.accentColor}
                                onChange={(e) => setForm((prev) => ({ ...prev, accentColor: e.target.value }))}
                                className="h-11 w-14 rounded-lg border border-[var(--border-strong)] p-1"
                            />
                        </div>
                    </div>
                </div>

                {/* Items Editor */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {form.mode === "menu"
                                ? pick(`2. Menu Items (${form.items.length}/30)`, `2. Daftar Menu (${form.items.length}/30)`)
                                : pick(`2. Bio Links (${form.items.length}/30)`, `2. Daftar Tautan (${form.items.length}/30)`)}
                        </h2>
                        <button
                            type="button"
                            disabled={form.items.length >= 30}
                            onClick={handleAddItem}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            {form.mode === "menu" ? pick("Add Dish", "Tambah Menu") : pick("Add Link", "Tambah Link")}
                        </button>
                    </div>

                    <div className="mt-4 space-y-3">
                        {form.items.map((item, idx) => (
                            <div
                                key={item.id}
                                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs font-bold text-[var(--ink-secondary)]">
                                        #{idx + 1}
                                    </span>
                                    <div className="flex items-center gap-3">
                                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(item.highlight)}
                                                onChange={(e) => handleUpdateItem(item.id, { highlight: e.target.checked })}
                                            />
                                            {form.mode === "menu" ? pick("Best Seller", "Favorit") : pick("Featured", "Utama")}
                                        </label>
                                        {form.items.length > 1 ? (
                                            <button
                                                type="button"
                                                aria-label={pick("Remove item", "Hapus item")}
                                                onClick={() => handleRemoveItem(item.id)}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:text-[var(--status-danger)]"
                                            >
                                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                        ) : null}
                                    </div>
                                </div>

                                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                    <input
                                        type="text"
                                        className="qr-input text-xs"
                                        placeholder={form.mode === "menu" ? pick("Item name", "Nama menu") : pick("Button title", "Judul tombol")}
                                        value={item.title}
                                        onChange={(e) => handleUpdateItem(item.id, { title: e.target.value })}
                                    />
                                    {form.mode === "menu" ? (
                                        <input
                                            type="text"
                                            className="qr-input font-mono text-xs"
                                            placeholder={pick("Price (e.g. Rp 28.000 or $5.50)", "Harga (mis. Rp 28.000)")}
                                            value={item.price}
                                            onChange={(e) => handleUpdateItem(item.id, { price: e.target.value })}
                                        />
                                    ) : (
                                        <input
                                            type="text"
                                            className="qr-input font-mono text-xs"
                                            placeholder="https://example.com"
                                            value={item.url}
                                            onChange={(e) => handleUpdateItem(item.id, { url: e.target.value })}
                                        />
                                    )}

                                    <input
                                        type="text"
                                        className="qr-input text-xs"
                                        placeholder={pick("Short subtitle / ingredients (optional)", "Deskripsi singkat / bahan (opsional)")}
                                        value={item.description}
                                        onChange={(e) => handleUpdateItem(item.id, { description: e.target.value })}
                                    />

                                    {form.mode === "menu" ? (
                                        <input
                                            type="text"
                                            className="qr-input text-xs"
                                            placeholder={pick("Category (e.g. Coffee, Pastry)", "Kategori (mis. Kopi, Camilan)")}
                                            value={item.category}
                                            onChange={(e) => handleUpdateItem(item.id, { category: e.target.value })}
                                        />
                                    ) : null}
                                </div>
                            </div>
                        ))}
                    </div>

                    {error ? (
                        <div
                            role="alert"
                            className="mt-4 rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger)]"
                        >
                            {error}
                        </div>
                    ) : null}

                    {statusMsg ? (
                        <div
                            role="status"
                            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--status-good)] bg-[var(--status-good-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-good)]"
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                                {statusMsg}
                            </span>
                            <a
                                href={`/u/${cleanSlug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold underline"
                            >
                                {pick("Open live page", "Buka halaman")}
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                        </div>
                    ) : null}

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                        {isSignedIn ? (
                            <button
                                type="button"
                                disabled={saving}
                                onClick={handleSave}
                                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                            >
                                {saving ? (
                                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <Save className="h-4 w-4" aria-hidden="true" />
                                )}
                                {editingId
                                    ? pick("Save & Update Live Page", "Simpan & Perbarui Halaman")
                                    : pick("Publish Live Page (/u/...)", "Terbitkan Halaman (/u/...)")}
                            </button>
                        ) : (
                            <Link
                                href="/login?next=/bio"
                                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                            >
                                <Lock className="h-4 w-4" aria-hidden="true" />
                                {pick("Sign In Free to Publish /u/ Page", "Masuk Gratis untuk Menerbitkan /u/")}
                            </Link>
                        )}
                    </div>
                </div>
            </div>

            {/* Right Sticky Live Phone Preview + Print Proof QR */}
            <aside className="proof-frame self-start h-fit rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs lg:sticky lg:top-20">
                <div className="proof-scroll lg:max-h-[calc(100dvh-6.25rem)] lg:overflow-y-auto lg:pr-0.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[var(--brand-accent)]">
                            /u/{cleanSlug}
                        </span>
                        <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ink-secondary)]">
                            {pick("Live Preview", "Pratinjau Langsung")}
                        </span>
                    </div>

                    {/* Mini Mobile Preview Shell */}
                    <div
                        className="mt-3 max-h-80 overflow-y-auto rounded-2xl border p-4"
                        style={{ backgroundColor: theme.pageBg, borderColor: theme.border, color: theme.ink }}
                    >
                        <div
                            className="rounded-xl border p-3.5 text-center"
                            style={{ backgroundColor: theme.cardBg, borderColor: theme.border }}
                        >
                            {form.badge ? (
                                <span
                                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold"
                                    style={{
                                        backgroundColor: `${form.accentColor}1A`,
                                        color: form.accentColor,
                                    }}
                                >
                                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                                    {form.badge}
                                </span>
                            ) : null}
                            <p className="mt-1.5 font-[family-name:var(--font-display)] text-xl font-extrabold leading-tight">
                                {form.title || "Page Title"}
                            </p>
                            {form.subtitle ? (
                                <p className="mt-1 text-[11px] leading-snug" style={{ color: theme.muted }}>
                                    {form.subtitle}
                                </p>
                            ) : null}
                        </div>

                        <div className="mt-3 space-y-2">
                            {form.items.slice(0, 6).map((item) => (
                                <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                                    style={
                                        item.highlight && form.mode === "bio"
                                            ? {
                                                  backgroundColor: form.accentColor,
                                                  borderColor: form.accentColor,
                                                  color: "#FFFFFF",
                                              }
                                            : {
                                                  backgroundColor: theme.cardBg,
                                                  borderColor: theme.border,
                                                  color: theme.ink,
                                              }
                                    }
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-bold">{item.title || "Item"}</p>
                                        {item.description ? (
                                            <p
                                                className="truncate text-[10px]"
                                                style={{
                                                    color:
                                                        item.highlight && form.mode === "bio"
                                                            ? "rgba(255,255,255,0.85)"
                                                            : theme.muted,
                                                }}
                                            >
                                                {item.description}
                                            </p>
                                        ) : null}
                                    </div>
                                    {form.mode === "menu" && item.price ? (
                                        <span className="shrink-0 font-mono text-[11px] font-bold" style={{ color: form.accentColor }}>
                                            {item.price}
                                        </span>
                                    ) : (
                                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Matching Print Proof QR Code */}
                    <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[var(--ink-primary)]">
                            <QrCode className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
                            {pick("Matching Print QR Code", "QR Code Cetak Otomatis")}
                        </div>
                        <div className="qr-paper-mat mx-auto mt-3 flex h-[196px] w-[196px] items-center justify-center rounded-xl border p-2">
                            <div ref={qrMountRef} />
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => handleDownloadQr("png")}
                                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-3 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                            >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                PNG 1024px
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDownloadQr("svg")}
                                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                SVG
                            </button>
                        </div>
                    </div>
                </div>
            </aside>
        </div>
    );
}
