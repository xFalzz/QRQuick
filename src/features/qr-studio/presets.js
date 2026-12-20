export const QR_TYPES = [
    { id: "url", name: "URL", trackable: true, hint: "Website, menu, or campaign link" },
    { id: "text", name: "Plain Text", trackable: false, hint: "Short note, promo code, or info" },
    { id: "wifi", name: "WiFi", trackable: false, hint: "Instant network join without typing" },
    { id: "whatsapp", name: "WhatsApp", trackable: false, hint: "Open a direct WhatsApp chat" },
    { id: "vcard", name: "vCard", trackable: false, hint: "Saveable contact card" },
    { id: "email", name: "Email", trackable: false, hint: "Pre-filled email composer" },
    { id: "phone", name: "Phone", trackable: false, hint: "Tap-to-call phone number" },
    { id: "sms", name: "SMS", trackable: false, hint: "Pre-filled text message" },
    { id: "maps", name: "Maps", trackable: false, hint: "Google Maps pin or address" },
    { id: "event", name: "Event", trackable: false, hint: "Add-to-calendar iCal invite" },
    { id: "pdf", name: "PDF Link", trackable: true, hint: "Hosted PDF menu or brochure" },
    { id: "gdrive", name: "Drive / Docs", trackable: true, hint: "Google Drive, Docs, or Slides URL" },
    { id: "apps", name: "App Link", trackable: true, hint: "Play Store, App Store, or Web app" },
    { id: "image", name: "Image URL", trackable: true, hint: "Hosted image link" },
];

export const DEFAULT_DESIGN = {
    dotsColor: "#141413",
    bgColor: "#ffffff",
    transparentBg: false,
    dotType: "rounded",
    cornerType: "extra-rounded",
    cornerDotType: "dot",
    cornerColor: "#141413",
    margin: 12,
    errorCorrection: "M",
    logoDataUrl: "",
    logoPresetId: "none",
    logoSize: 0.34,
    frameStyle: "none",
    frameLabel: "SCAN ME",
    frameColor: "#141413",
};

export const DESIGN_PRESETS = [
    {
        id: "classic-print",
        name: "Classic Print",
        dotsColor: "#141413",
        bgColor: "#ffffff",
        cornerColor: "#141413",
        dotType: "square",
        cornerType: "square",
        cornerDotType: "square",
        frameStyle: "none",
        frameColor: "#141413",
    },
    {
        id: "optical-cobalt",
        name: "Optical Cobalt",
        dotsColor: "#1D4ED8",
        bgColor: "#ffffff",
        cornerColor: "#141413",
        dotType: "rounded",
        cornerType: "extra-rounded",
        cornerDotType: "dot",
        frameStyle: "bottom-pill",
        frameColor: "#1D4ED8",
    },
    {
        id: "warm-espresso",
        name: "Cafe Menu",
        dotsColor: "#3F2618",
        bgColor: "#FFFDF9",
        cornerColor: "#78350F",
        dotType: "classy-rounded",
        cornerType: "extra-rounded",
        cornerDotType: "dot",
        frameStyle: "minimal-card",
        frameColor: "#3F2618",
    },
    {
        id: "forest-ink",
        name: "Forest Ink",
        dotsColor: "#065F46",
        bgColor: "#ffffff",
        cornerColor: "#064E3B",
        dotType: "dots",
        cornerType: "dot",
        cornerDotType: "dot",
        frameStyle: "top-banner",
        frameColor: "#065F46",
    },
    {
        id: "slate-modern",
        name: "Slate Studio",
        dotsColor: "#1E293B",
        bgColor: "#F8FAFC",
        cornerColor: "#0F172A",
        dotType: "extra-rounded",
        cornerType: "extra-rounded",
        cornerDotType: "dot",
        frameStyle: "minimal-card",
        frameColor: "#0F172A",
    },
    {
        id: "crimson-poster",
        name: "Event Poster",
        dotsColor: "#991B1B",
        bgColor: "#ffffff",
        cornerColor: "#141413",
        dotType: "classy",
        cornerType: "square",
        cornerDotType: "square",
        frameStyle: "bottom-pill",
        frameColor: "#991B1B",
    },
];

function svgToDataUrl(svg) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const BUILTIN_LOGO_PRESETS = [
    { id: "none", name: "No logo", dataUrl: "" },
    {
        id: "link",
        name: "Link",
        dataUrl: svgToDataUrl(
            `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="#1D4ED8"/><path d="M40 56a12 12 0 0 0 17 0l8-8a12 12 0 0 0-17-17l-4 4" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/><path d="M56 40a12 12 0 0 0-17 0l-8 8a12 12 0 0 0 17 17l4-4" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/></svg>`,
        ),
    },
    {
        id: "wifi",
        name: "WiFi",
        dataUrl: svgToDataUrl(
            `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="#0F172A"/><path d="M22 40a38 38 0 0 1 52 0" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/><path d="M32 52a24 24 0 0 1 32 0" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/><circle cx="48" cy="66" r="5" fill="#fff"/></svg>`,
        ),
    },
    {
        id: "whatsapp",
        name: "Chat",
        dataUrl: svgToDataUrl(
            `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="#047857"/><path d="M48 22a24 24 0 0 0-20.8 36L24 72l14.5-3.1A24 24 0 1 0 48 22Z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M39 40c1 6 7 12 13 13l4-3 5 3-2 4c-9 0-21-12-21-21l4-2 3 5-6 1Z" fill="#fff"/></svg>`,
        ),
    },
    {
        id: "location",
        name: "Map",
        dataUrl: svgToDataUrl(
            `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="#B91C1C"/><path d="M48 74s18-16.5 18-30a18 18 0 1 0-36 0c0 13.5 18 30 18 30Z" fill="none" stroke="#fff" stroke-width="6"/><circle cx="48" cy="44" r="6" fill="#fff"/></svg>`,
        ),
    },
    {
        id: "contact",
        name: "Card",
        dataUrl: svgToDataUrl(
            `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="#374151"/><circle cx="48" cy="37" r="11" fill="none" stroke="#fff" stroke-width="6"/><path d="M27 71c3-11 11-17 21-17s18 6 21 17" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`,
        ),
    },
];

export const FRAME_STYLES = [
    { id: "none", name: "None" },
    { id: "bottom-pill", name: "Bottom Pill" },
    { id: "top-banner", name: "Top Banner" },
    { id: "minimal-card", name: "Minimal Card" },
];

export const EXPORT_SIZES = [
    { value: 512, label: "512 px (Web)" },
    { value: 1024, label: "1024 px (Standard Print)" },
    { value: 2048, label: "2048 px (Poster / High DPI)" },
];
