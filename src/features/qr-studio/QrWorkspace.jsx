"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
    AppWindow,
    ArrowDown,
    ArrowUp,
    BarChart3,
    Calendar,
    Clock,
    FileSpreadsheet,
    FileText,
    Image as ImageIcon,
    Link as LinkIcon,
    Mail,
    MapPin,
    MessageSquare,
    Phone,
    QrCode,
    RefreshCw,
    Smartphone,
    Type,
    User,
    Wifi,
    X,
} from "lucide-react";
import QrDesignStudio from "./QrDesignStudio";
import QrFormFields from "./QrFormFields";
import QrPreviewProof from "./QrPreviewProof";
import LocalHistoryPanel from "./LocalHistoryPanel";
import TrackingPanel from "@/features/qr-tracking/TrackingPanel";
import { DEFAULT_DESIGN, QR_TYPES } from "./presets";
import { addHistoryEntry, loadHistory, removeHistoryEntry, subscribeHistory } from "./history-store";
import { buildQrPayload, getFormSectionForType, isTrackableType, validateQrForm } from "@/lib/qr-payloads";
import { safeReadJson } from "@/lib/utils";
import { useLang } from "@/components/LanguageProvider";

const TYPE_ICONS = {
    url: LinkIcon,
    text: Type,
    wifi: Wifi,
    whatsapp: MessageSquare,
    vcard: User,
    email: Mail,
    phone: Phone,
    sms: Smartphone,
    maps: MapPin,
    event: Calendar,
    pdf: FileText,
    gdrive: FileSpreadsheet,
    apps: AppWindow,
    image: ImageIcon,
};

const EMPTY_HISTORY = [];

const INITIAL_FORMS = {
    url: { value: "", utm: { source: "", medium: "", campaign: "" } },
    text: { value: "" },
    wifi: { ssid: "", password: "", encryption: "WPA", hidden: false },
    whatsapp: { phone: "", message: "" },
    phone: { number: "" },
    email: { to: "", subject: "", body: "" },
    sms: { phone: "", message: "" },
    vcard: { firstName: "", lastName: "", organization: "", title: "", phone: "", email: "", address: "", website: "", note: "" },
    maps: { location: "", label: "" },
    event: { title: "", start: "", end: "", location: "", description: "" },
    apps: { platform: "web", url: "" },
    file: { url: "" },
};

export default function QrWorkspace({
    initialType = "url",
    initialMode = "static",
    initialTab = "studio",
}) {
    const { lang, pick } = useLang();
    const validInitialType = QR_TYPES.some((t) => t.id === initialType) ? initialType : "url";
    const [activeTab, setActiveTab] = useState(initialTab);
    const [qrType, setQrType] = useState(validInitialType);
    const [qrMode, setQrMode] = useState(
        initialMode === "dynamic" && isTrackableType(validInitialType) ? "dynamic" : "static",
    );
    const [forms, setForms] = useState(INITIAL_FORMS);
    const [dynamicOptions, setDynamicOptions] = useState({ customSlug: "", label: "", expiresAt: "" });
    const [design, setDesign] = useState(DEFAULT_DESIGN);

    const [generatedValue, setGeneratedValue] = useState("");
    const [generatedMode, setGeneratedMode] = useState("static");
    const [shortLinkResult, setShortLinkResult] = useState(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [formError, setFormError] = useState(null);

    const history = useSyncExternalStore(subscribeHistory, loadHistory, () => EMPTY_HISTORY);
    const [trackingTargetCode, setTrackingTargetCode] = useState("");
    const [toast, setToast] = useState(null);
    const [proofInView, setProofInView] = useState(false);
    const tabRefs = useRef({});
    const tabIds = ["studio", "tracking", "history"];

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
        const t = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(t);
    }, [toast]);

    // Track whether the Print Proof card is visible on mobile/tablet so the floating bar toggles Jump <-> Edit
    useEffect(() => {
        if (activeTab !== "studio" || typeof IntersectionObserver === "undefined") return;
        const target = document.getElementById("qr-print-proof");
        if (!target) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                setProofInView(Boolean(entry?.isIntersecting));
            },
            { threshold: 0.2 },
        );
        observer.observe(target);
        return () => observer.disconnect();
    }, [activeTab]);

    const scrollToTarget = (elementId) => {
        if (typeof document === "undefined") return;
        const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        document.getElementById(elementId)?.scrollIntoView({
            behavior: prefersReduced ? "auto" : "smooth",
            block: "start",
        });
    };

    // Apply optional one-shot handoff from AI Studio (/ai -> /studio) or Track History (/track -> /studio)
    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (!active || typeof window === "undefined") return;
            try {
                const raw = sessionStorage.getItem("qrquick_studio_handoff");
                if (!raw) return;
                sessionStorage.removeItem("qrquick_studio_handoff");
                const handoff = JSON.parse(raw);

                const resolvedType =
                    handoff.qrType && QR_TYPES.some((t) => t.id === handoff.qrType) ? handoff.qrType : null;
                if (resolvedType) {
                    setQrType(resolvedType);
                }
                const targetType = resolvedType || validInitialType;
                if (handoff.qrMode === "dynamic" && isTrackableType(targetType)) {
                    setQrMode("dynamic");
                } else if (handoff.qrMode === "static" || !isTrackableType(targetType)) {
                    setQrMode("static");
                }

                if (handoff.formSection && handoff.formPatch && INITIAL_FORMS[handoff.formSection]) {
                    setForms((prev) => ({
                        ...prev,
                        [handoff.formSection]: { ...prev[handoff.formSection], ...handoff.formPatch },
                    }));
                }
                if (handoff.designPatch) {
                    setDesign((prev) => ({ ...prev, ...handoff.designPatch }));
                }
                if (handoff.dynamicPatch) {
                    setDynamicOptions((prev) => ({ ...prev, ...handoff.dynamicPatch }));
                }
                if (handoff.shortLinkResult) {
                    setShortLinkResult(handoff.shortLinkResult);
                    setGeneratedMode("dynamic");
                    setGeneratedValue(handoff.shortLinkResult.shortUrl || "");
                } else if (handoff.encodedValue) {
                    setShortLinkResult(null);
                    setGeneratedMode("static");
                    setGeneratedValue(handoff.encodedValue);
                }

                notify(
                    "success",
                    handoff.source === "history"
                        ? pick("Loaded QR code into Studio.", "QR code berhasil dimuat ke Studio.")
                        : pick("Loaded preset from AI Studio.", "Preset dari AI Studio berhasil dimuat."),
                );
            } catch {
                // ignore corrupt handoff payload
            }
        });
        return () => {
            active = false;
        };
    }, [notify, pick, validInitialType]);

    const currentTypeMeta = useMemo(() => QR_TYPES.find((t) => t.id === qrType) || QR_TYPES[0], [qrType]);
    const canTrack = isTrackableType(qrType);

    const livePayload = useMemo(() => buildQrPayload(qrType, forms), [qrType, forms]);
    const validation = useMemo(() => validateQrForm(qrType, forms, lang), [qrType, forms, lang]);

    const previewValue = useMemo(() => {
        if (qrMode === "dynamic" && shortLinkResult?.shortUrl) {
            return shortLinkResult.shortUrl;
        }
        if (generatedValue && generatedMode === "static") {
            return livePayload || generatedValue;
        }
        return validation.valid ? livePayload : "";
    }, [qrMode, shortLinkResult, generatedValue, generatedMode, livePayload, validation.valid]);

    const hasActiveData = Boolean(previewValue);

    const handleUpdateSection = (section, patch) => {
        setFormError(null);
        setForms((prev) => ({
            ...prev,
            [section]: { ...prev[section], ...patch },
        }));
        if (shortLinkResult) {
            setShortLinkResult(null);
        }
    };

    const handleUpdateDynamic = (patch) => {
        setFormError(null);
        setDynamicOptions((prev) => ({ ...prev, ...patch }));
        if (shortLinkResult) {
            setShortLinkResult(null);
        }
    };

    const handleSelectType = (nextType) => {
        setQrType(nextType);
        setFormError(null);
        setShortLinkResult(null);
        setGeneratedValue("");
        if (!isTrackableType(nextType)) {
            setQrMode("static");
        }
    };

    const handleGenerate = async (event) => {
        event.preventDefault();
        setFormError(null);

        const check = validateQrForm(qrType, forms, lang);
        if (!check.valid) {
            setFormError(check.message);
            return;
        }

        const payload = buildQrPayload(qrType, forms);
        if (!payload) {
            setFormError(pick("Please enter valid details before generating.", "Harap lengkapi data yang valid sebelum membuat QR."));
            return;
        }

        const section = getFormSectionForType(qrType);
        const formSnapshot = forms[section];

        // Static QR: instant local generation, zero server call
        if (qrMode === "static" || !canTrack) {
            setShortLinkResult(null);
            setGeneratedMode("static");
            setGeneratedValue(payload);
            addHistoryEntry({
                id: `static-${Date.now()}`,
                qrType,
                mode: "static",
                encodedValue: payload,
                longLink: payload,
                formSection: section,
                formData: formSnapshot,
                design,
                createdAt: new Date().toISOString(),
            });
            notify("success", pick("Static QR code ready to export.", "QR code statis siap diekspor."));
            return;
        }

        // Validate optional expiration date client-side before calling API
        let expiresAtIso;
        if (dynamicOptions.expiresAt) {
            const parsedDate = new Date(dynamicOptions.expiresAt);
            if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
                setFormError(
                    pick(
                        "Expiration date and time must be in the future.",
                        "Tanggal dan waktu kedaluwarsa harus di masa mendatang.",
                    ),
                );
                return;
            }
            expiresAtIso = parsedDate.toISOString();
        }

        setIsGenerating(true);
        try {
            const response = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    longLink: payload,
                    customSlug: dynamicOptions.customSlug.trim() || undefined,
                    qrType,
                    label: dynamicOptions.label.trim() || undefined,
                    expiresAt: expiresAtIso,
                }),
                signal: AbortSignal.timeout(10_000),
            });

            const data = await safeReadJson(response);
            if (!response.ok || !data) {
                setFormError(
                    data?.message ||
                        pick("Could not create dynamic short link.", "Gagal membuat short link dinamis."),
                );
                return;
            }

            const origin = window.location.origin;
            const shortUrl = `${origin}/${data.shortLink}`;

            setShortLinkResult({ ...data, shortUrl });
            setGeneratedMode("dynamic");
            setGeneratedValue(shortUrl);

            addHistoryEntry({
                id: data.id,
                qrType,
                mode: "dynamic",
                shortLink: data.shortLink,
                editToken: data.editToken || undefined,
                label: data.label,
                encodedValue: shortUrl,
                longLink: data.longLink,
                formSection: section,
                formData: formSnapshot,
                isActive: data.isActive,
                design,
                createdAt: data.createdAt,
            });
            notify(
                "success",
                pick(`Dynamic QR created at /${data.shortLink}`, `QR Dinamis dibuat di /${data.shortLink}`),
            );
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setFormError(
                    pick(
                        "Server timed out. You can switch to Static mode for instant offline generation.",
                        "Waktu tunggu server habis. Anda dapat beralih ke mode Statis untuk pembuatan offline instan.",
                    ),
                );
            } else {
                setFormError(
                    pick(
                        "Could not reach the short-link server. Switch to Static mode to generate offline.",
                        "Server short-link tidak dapat dijangkau. Beralih ke mode Statis untuk membuat QR offline.",
                    ),
                );
            }
        } finally {
            setIsGenerating(false);
        }
    };

    const handleRestoreHistory = (item) => {
        setActiveTab("studio");
        setFormError(null);
        if (item.design) {
            setDesign({ ...DEFAULT_DESIGN, ...item.design });
        }
        const restoredType = QR_TYPES.some((t) => t.id === item.qrType) ? item.qrType : "url";
        const restoredMode = item.mode === "dynamic" && isTrackableType(restoredType) ? "dynamic" : "static";
        setQrType(restoredType);
        setQrMode(restoredMode);

        const section = item.formSection || getFormSectionForType(restoredType);
        if (item.formData && INITIAL_FORMS[section]) {
            setForms((prev) => ({
                ...prev,
                [section]: { ...INITIAL_FORMS[section], ...item.formData },
            }));
        } else if (section === "url") {
            setForms((prev) => ({
                ...prev,
                url: { value: item.longLink || "", utm: { source: "", medium: "", campaign: "" } },
            }));
        } else if (section === "text") {
            setForms((prev) => ({ ...prev, text: { value: item.encodedValue || "" } }));
        } else if (section === "file") {
            setForms((prev) => ({ ...prev, file: { url: item.longLink || item.encodedValue || "" } }));
        } else if (section === "apps") {
            setForms((prev) => ({ ...prev, apps: { platform: "web", url: item.longLink || item.encodedValue || "" } }));
        }

        if (restoredMode === "dynamic" && item.shortLink) {
            setShortLinkResult({
                shortLink: item.shortLink,
                shortUrl: item.encodedValue,
                longLink: item.longLink,
                label: item.label,
                editToken: item.editToken,
            });
            setGeneratedMode("dynamic");
            setGeneratedValue(item.encodedValue);
        } else {
            setShortLinkResult(null);
            setGeneratedMode("static");
            setGeneratedValue(item.encodedValue);
        }
        notify("success", pick("Loaded QR code into Studio.", "QR code berhasil dimuat ke Studio."));
        if (typeof document !== "undefined") {
            const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
            document.getElementById("studio")?.scrollIntoView({
                behavior: prefersReduced ? "auto" : "smooth",
                block: "start",
            });
        }
    };

    const handleOpenTracking = (shortCode) => {
        setTrackingTargetCode(shortCode);
        setActiveTab("tracking");
    };

    return (
        <section id="studio" className="mx-auto mt-6 max-w-6xl px-4 pb-20 sm:mt-8 sm:px-6 lg:pb-0">
            {/* Accessible Inline Toast Banner */}
            {toast ? (
                <div
                    role={toast.type === "error" ? "alert" : "status"}
                    aria-live="polite"
                    className={`animate-toast-in fixed inset-x-4 bottom-20 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg sm:inset-x-auto sm:right-4 sm:w-full sm:max-w-sm lg:bottom-4 ${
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
                        className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-black/10"
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            ) : null}

            {/* Accessible Workspace Mode Tabs (single-row segmented bar on phones) */}
            <div
                role="tablist"
                aria-label={pick("QRQuick workspace views", "Tampilan workspace QRQuick")}
                className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 sm:inline-flex sm:w-auto sm:gap-1.5"
            >
                {[
                    { id: "studio", label: pick("QR Studio", "QR Studio"), shortLabel: pick("Studio", "Studio"), icon: QrCode },
                    { id: "tracking", label: pick("Tracking & Scanner", "Lacak & Pindai"), shortLabel: pick("Track", "Lacak"), icon: BarChart3 },
                    { id: "history", label: pick(`History (${history.length})`, `Riwayat (${history.length})`), shortLabel: pick(`Saved (${history.length})`, `Riwayat (${history.length})`), icon: Clock },
                ].map((tab, index) => {
                    const Icon = tab.icon;
                    const selected = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            ref={(el) => {
                                tabRefs.current[tab.id] = el;
                            }}
                            id={`tab-${tab.id}`}
                            type="button"
                            role="tab"
                            tabIndex={selected ? 0 : -1}
                            aria-selected={selected}
                            aria-controls={`panel-${tab.id}`}
                            onClick={() => setActiveTab(tab.id)}
                            onKeyDown={(e) => handleTabKeyDown(e, index)}
                            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors sm:gap-2 sm:px-4 sm:text-sm ${
                                selected
                                    ? "bg-[var(--brand-solid)] text-white"
                                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            }`}
                        >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate sm:hidden">{tab.shortLabel}</span>
                            <span className="hidden sm:inline">{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Tab 1: Split Workbench QR Studio */}
            <div
                id="panel-studio"
                role="tabpanel"
                aria-labelledby="tab-studio"
                hidden={activeTab !== "studio"}
                className="mt-5 sm:mt-6"
            >
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
                    {/* Left Column: Type Grid + Mode + Form + Design */}
                    <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                        {/* Symmetric 14-Type Selector (3 cols on mobile cuts vertical sprawl cleanly while keeping >=48px targets) */}
                        <div className="mb-5">
                            <p className="mb-2.5 text-sm font-semibold text-[var(--ink-primary)]">
                                {pick("1. Choose QR type", "1. Pilih tipe QR")}
                            </p>
                            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-7 lg:grid-cols-4 xl:grid-cols-7">
                                {QR_TYPES.map((type) => {
                                    const Icon = TYPE_ICONS[type.id] || LinkIcon;
                                    const active = qrType === type.id;
                                    return (
                                        <button
                                            key={type.id}
                                            type="button"
                                            aria-pressed={active}
                                            onClick={() => handleSelectType(type.id)}
                                            className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center text-xs font-medium transition-colors ${
                                                active
                                                    ? "border-[var(--brand-solid)] bg-[var(--brand-solid)] text-white"
                                                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                                            }`}
                                        >
                                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                            <span className="leading-tight">{pick(type.name, type.nameId)}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Transparent Static vs Dynamic Toggle */}
                        {canTrack ? (
                            <div className="mb-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                                            {pick("2. Encoding mode", "2. Mode pengkodean")}
                                        </p>
                                        <p className="text-xs text-[var(--ink-secondary)]">
                                            {qrMode === "static"
                                                ? pick(
                                                      "Encodes your exact URL directly. Never expires and never redirects.",
                                                      "Mengodekan URL persis secara langsung. Tidak pernah kedaluwarsa dan tanpa redirect.",
                                                  )
                                                : pick(
                                                      "Creates a QRQuick short link with scan analytics and editable destination.",
                                                      "Membuat short link QRQuick dengan analitik scan dan tujuan yang bisa diubah.",
                                                  )}
                                        </p>
                                    </div>
                                    <div className="grid w-full shrink-0 grid-cols-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 sm:inline-flex sm:w-auto">
                                        <button
                                            type="button"
                                            aria-pressed={qrMode === "static"}
                                            onClick={() => {
                                                setQrMode("static");
                                                setShortLinkResult(null);
                                            }}
                                            className={`min-h-11 rounded-md px-2.5 text-xs font-semibold transition-colors sm:px-3 ${
                                                qrMode === "static"
                                                    ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                                                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                                            }`}
                                        >
                                            {pick("Static (Direct)", "Statis (Langsung)")}
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={qrMode === "dynamic"}
                                            onClick={() => setQrMode("dynamic")}
                                            className={`min-h-11 rounded-md px-2.5 text-xs font-semibold transition-colors sm:px-3 ${
                                                qrMode === "dynamic"
                                                    ? "bg-[var(--brand-solid)] text-white"
                                                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                                            }`}
                                        >
                                            {pick("Dynamic (Trackable)", "Dinamis (Terlacak)")}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        {/* Form */}
                        <form onSubmit={handleGenerate} noValidate>
                            <div className="mb-4">
                                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                    {pick(`${currentTypeMeta.name} details`, `Detail ${currentTypeMeta.nameId}`)}
                                </h2>
                                <p className="text-sm text-[var(--ink-secondary)]">
                                    {pick(currentTypeMeta.hint, currentTypeMeta.hintId)}
                                </p>
                            </div>

                            <QrFormFields
                                qrType={qrType}
                                forms={forms}
                                onUpdateSection={handleUpdateSection}
                                qrMode={canTrack ? qrMode : "static"}
                                dynamicOptions={dynamicOptions}
                                onUpdateDynamic={handleUpdateDynamic}
                            />

                            {formError ? (
                                <div
                                    role="alert"
                                    className="mt-4 rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger)]"
                                >
                                    {formError}
                                </div>
                            ) : null}

                            <div className="mt-5 flex flex-wrap items-center gap-3">
                                <button
                                    type="submit"
                                    disabled={isGenerating}
                                    className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                                >
                                    {isGenerating ? (
                                        <>
                                            <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                            {pick("Creating dynamic link...", "Membuat link dinamis...")}
                                        </>
                                    ) : qrMode === "dynamic" && canTrack ? (
                                        pick("Create Dynamic QR & Short Link", "Buat QR Dinamis & Short Link")
                                    ) : (
                                        pick("Save & Lock Static QR", "Simpan & Kunci QR Statis")
                                    )}
                                </button>
                            </div>
                        </form>

                        {/* Design Studio */}
                        <QrDesignStudio
                            design={design}
                            onChange={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
                            onLogoError={(msg) => notify("error", msg)}
                        />
                    </div>

                    {/* Right Column: Sticky Live Print Proof */}
                    <QrPreviewProof
                        encodedValue={previewValue}
                        hasActiveData={hasActiveData}
                        mode={shortLinkResult ? "dynamic" : "static"}
                        shortLinkResult={shortLinkResult}
                        design={design}
                        onAutoFixContrast={() =>
                            setDesign((prev) => ({
                                ...prev,
                                dotsColor: "#141413",
                                cornerColor: "#141413",
                                bgColor: "#ffffff",
                                transparentBg: false,
                            }))
                        }
                        onNotify={notify}
                        onOpenTracking={handleOpenTracking}
                    />
                </div>
            </div>

            {/* Tab 2: Tracking & Scanner */}
            <div
                id="panel-tracking"
                role="tabpanel"
                aria-labelledby="tab-tracking"
                hidden={activeTab !== "tracking"}
                className="mt-6"
            >
                {activeTab === "tracking" ? (
                    <TrackingPanel
                        key={trackingTargetCode || "manual"}
                        initialCode={trackingTargetCode}
                        onNotify={notify}
                    />
                ) : null}
            </div>

            {/* Tab 3: Browser Local History */}
            <div
                id="panel-history"
                role="tabpanel"
                aria-labelledby="tab-history"
                hidden={activeTab !== "history"}
                className="mt-6"
            >
                <LocalHistoryPanel
                    items={history}
                    onRestore={handleRestoreHistory}
                    onInspect={handleOpenTracking}
                    onRemove={(id) => {
                        removeHistoryEntry(id);
                        notify("success", pick("Removed from local history.", "Dihapus dari riwayat lokal."));
                    }}
                    onNotify={notify}
                />
            </div>
            {/* Mobile / Tablet Floating Quick-Jump Bar to Live QR Proof (hidden on lg+ where sticky sidebar is visible) */}
            {activeTab === "studio" ? (
                <div className="pointer-events-none fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center lg:hidden">
                    <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-[var(--border-strong)]/40 bg-[var(--bg-surface)]/95 px-3.5 py-2 shadow-lg backdrop-blur-md">
                        <div className="flex min-w-0 items-center gap-2">
                            <span
                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                    hasActiveData ? "bg-[var(--status-good)]" : "bg-[var(--ink-secondary)]/50"
                                }`}
                                aria-hidden="true"
                            />
                            <span className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                                {!hasActiveData
                                    ? pick("Sample QR Preview", "Contoh Pratinjau QR")
                                    : shortLinkResult
                                      ? pick("Dynamic QR Ready", "QR Dinamis Siap")
                                      : pick("Static QR Ready", "QR Statis Siap")}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => scrollToTarget(proofInView ? "studio" : "qr-print-proof")}
                            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)]"
                        >
                            {proofInView ? (
                                <>
                                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                                    {pick("Edit QR", "Edit QR")}
                                </>
                            ) : (
                                <>
                                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                                    {pick("Preview & Export", "Lihat QR & Ekspor")}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            ) : null}
        </section>
    );
}
