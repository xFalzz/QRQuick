"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
    AppWindow,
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
import { buildQrPayload, isTrackableType, validateQrForm } from "@/lib/qr-payloads";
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
    const { pick } = useLang();
    const validInitialType = QR_TYPES.some((t) => t.id === initialType) ? initialType : "url";
    const [activeTab, setActiveTab] = useState(initialTab);
    const [qrType, setQrType] = useState(validInitialType);
    const [qrMode, setQrMode] = useState(
        initialMode === "dynamic" && isTrackableType(validInitialType) ? "dynamic" : "static",
    );
    const [forms, setForms] = useState(INITIAL_FORMS);
    const [dynamicOptions, setDynamicOptions] = useState({ customSlug: "", label: "", expiresAt: "" });
    const [design, setDesign] = useState(DEFAULT_DESIGN);

    // Generated state (separated cleanly from user form inputs!)
    const [generatedValue, setGeneratedValue] = useState("");
    const [generatedMode, setGeneratedMode] = useState("static");
    const [shortLinkResult, setShortLinkResult] = useState(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [formError, setFormError] = useState(null);

    // Tracking & History state
    const history = useSyncExternalStore(subscribeHistory, loadHistory, () => EMPTY_HISTORY);
    const [trackingTargetCode, setTrackingTargetCode] = useState("");
    const [toast, setToast] = useState(null);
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

    // Apply optional one-shot handoff from AI Studio (/ai -> /studio)
    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (!active || typeof window === "undefined") return;
            try {
                const raw = sessionStorage.getItem("qrquick_studio_handoff");
                if (!raw) return;
                sessionStorage.removeItem("qrquick_studio_handoff");
                const handoff = JSON.parse(raw);
                if (handoff.qrType && QR_TYPES.some((t) => t.id === handoff.qrType)) {
                    setQrType(handoff.qrType);
                    if (!isTrackableType(handoff.qrType)) {
                        setQrMode("static");
                    }
                }
                if (handoff.qrMode === "dynamic" || handoff.qrMode === "static") {
                    setQrMode(handoff.qrMode);
                }
                if (handoff.formSection && handoff.formPatch) {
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
                notify("success", pick("Loaded preset from AI Studio.", "Preset dari AI Studio berhasil dimuat."));
            } catch {
                // ignore corrupt handoff payload
            }
        });
        return () => {
            active = false;
        };
    }, [notify, pick]);

    const currentTypeMeta = useMemo(() => QR_TYPES.find((t) => t.id === qrType) || QR_TYPES[0], [qrType]);
    const canTrack = isTrackableType(qrType);

    // Live payload preview for static mode
    const livePayload = useMemo(() => buildQrPayload(qrType, forms), [qrType, forms]);
    const validation = useMemo(() => validateQrForm(qrType, forms), [qrType, forms]);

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
        // If user edits target after generating a dynamic link, clear stale shortLinkResult
        if (shortLinkResult) {
            setShortLinkResult(null);
        }
    };

    const handleSelectType = (nextType) => {
        setQrType(nextType);
        setFormError(null);
        setShortLinkResult(null);
        if (!isTrackableType(nextType)) {
            setQrMode("static");
        }
    };

    const handleGenerate = async (event) => {
        event.preventDefault();
        setFormError(null);

        const check = validateQrForm(qrType, forms);
        if (!check.valid) {
            setFormError(check.message);
            return;
        }

        const payload = buildQrPayload(qrType, forms);
        if (!payload) {
            setFormError("Please enter valid details before generating.");
            return;
        }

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
                design,
                createdAt: new Date().toISOString(),
            });
            notify("success", "Static QR code ready to export.");
            return;
        }

        // Dynamic QR: create trackable short link via hardened POST /api/links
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
                    expiresAt: dynamicOptions.expiresAt
                        ? new Date(dynamicOptions.expiresAt).toISOString()
                        : undefined,
                }),
                signal: AbortSignal.timeout(10_000),
            });

            const data = await response.json();
            if (!response.ok) {
                setFormError(data?.message || "Could not create dynamic short link.");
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
                editToken: data.editToken,
                label: data.label,
                encodedValue: shortUrl,
                longLink: data.longLink,
                isActive: data.isActive,
                design,
                createdAt: data.createdAt,
            });
            notify("success", `Dynamic QR created at /${data.shortLink}`);
        } catch (err) {
            if (err instanceof DOMException && err.name === "TimeoutError") {
                setFormError("Server timed out. You can switch to Static mode for instant offline generation.");
            } else {
                setFormError("Could not reach the short-link server. Switch to Static mode to generate offline.");
            }
        } finally {
            setIsGenerating(false);
        }
    };

    const handleRestoreHistory = (item) => {
        setActiveTab("studio");
        if (item.design) {
            setDesign({ ...DEFAULT_DESIGN, ...item.design });
        }
        setQrType(item.qrType || "url");
        setQrMode(item.mode || "static");
        if (item.qrType === "url") {
            setForms((prev) => ({
                ...prev,
                url: { value: item.longLink || "", utm: { source: "", medium: "", campaign: "" } },
            }));
        } else if (item.qrType === "text") {
            setForms((prev) => ({ ...prev, text: { value: item.encodedValue || "" } }));
        }
        if (item.mode === "dynamic" && item.shortLink) {
            setShortLinkResult({
                shortLink: item.shortLink,
                shortUrl: item.encodedValue,
                longLink: item.longLink,
                editToken: item.editToken,
            });
            setGeneratedMode("dynamic");
            setGeneratedValue(item.encodedValue);
        } else {
            setShortLinkResult(null);
            setGeneratedMode("static");
            setGeneratedValue(item.encodedValue);
        }
        notify("success", "Loaded QR code into Studio.");
    };

    const handleOpenTracking = (shortCode) => {
        setTrackingTargetCode(shortCode);
        setActiveTab("tracking");
    };

    return (
        <section id="studio" className="mx-auto mt-8 max-w-6xl px-4 sm:px-6">
            {/* Accessible Inline Toast Banner */}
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

            {/* Accessible Workspace Mode Tabs */}
            <div
                role="tablist"
                aria-label="QRQuick workspace views"
                className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5"
            >
                {[
                    { id: "studio", label: "QR Studio", icon: QrCode },
                    { id: "tracking", label: "Tracking & Scanner", icon: BarChart3 },
                    { id: "history", label: `History (${history.length})`, icon: Clock },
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
                            className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
                                selected
                                    ? "bg-[var(--brand-solid)] text-white"
                                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            }`}
                        >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            <span>{tab.label}</span>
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
                className="mt-6"
            >
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
                    {/* Left Column: Type Grid + Mode + Form + Design */}
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                        {/* Symmetric 14-Type Selector */}
                        <div className="mb-5">
                            <p className="mb-2.5 text-sm font-semibold text-[var(--ink-primary)]">
                                1. Choose QR type
                            </p>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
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
                                            <span className="leading-tight">{type.name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Transparent Static vs Dynamic Toggle */}
                        {canTrack ? (
                            <div className="mb-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                                            2. Encoding mode
                                        </p>
                                        <p className="text-xs text-[var(--ink-secondary)]">
                                            {qrMode === "static"
                                                ? "Encodes your exact URL directly. Never expires and never redirects."
                                                : "Creates a QRQuick short link with scan analytics and editable destination."}
                                        </p>
                                    </div>
                                    <div className="inline-flex shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
                                        <button
                                            type="button"
                                            aria-pressed={qrMode === "static"}
                                            onClick={() => {
                                                setQrMode("static");
                                                setShortLinkResult(null);
                                            }}
                                            className={`min-h-10 rounded-md px-3 text-xs font-semibold transition-colors ${
                                                qrMode === "static"
                                                    ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                                                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                                            }`}
                                        >
                                            Static (Direct)
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={qrMode === "dynamic"}
                                            onClick={() => setQrMode("dynamic")}
                                            className={`min-h-10 rounded-md px-3 text-xs font-semibold transition-colors ${
                                                qrMode === "dynamic"
                                                    ? "bg-[var(--brand-solid)] text-white"
                                                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                                            }`}
                                        >
                                            Dynamic (Trackable)
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        {/* Form */}
                        <form onSubmit={handleGenerate} noValidate>
                            <div className="mb-4">
                                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                    {currentTypeMeta.name} details
                                </h2>
                                <p className="text-sm text-[var(--ink-secondary)]">{currentTypeMeta.hint}</p>
                            </div>

                            <QrFormFields
                                qrType={qrType}
                                forms={forms}
                                onUpdateSection={handleUpdateSection}
                                qrMode={canTrack ? qrMode : "static"}
                                dynamicOptions={dynamicOptions}
                                onUpdateDynamic={(patch) => setDynamicOptions((prev) => ({ ...prev, ...patch }))}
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
                                            Creating dynamic link...
                                        </>
                                    ) : qrMode === "dynamic" && canTrack ? (
                                        "Create Dynamic QR & Short Link"
                                    ) : (
                                        "Save & Lock Static QR"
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
                        notify("success", "Removed from local history.");
                    }}
                    onNotify={notify}
                />
            </div>
        </section>
    );
}
