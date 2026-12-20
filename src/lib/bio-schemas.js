import { z } from "zod";
import { validateCustomSlug, validateTargetUrl } from "./url-validation";

export const BIO_THEMES = {
    "print-proof": {
        id: "print-proof",
        labelEn: "Optical Print Proof",
        labelId: "Optical Print Proof",
        pageBg: "#F7F6F2",
        cardBg: "#FFFFFF",
        border: "#DDD9CE",
        ink: "#141413",
        muted: "#52524C",
        accent: "#1D4ED8",
    },
    espresso: {
        id: "espresso",
        labelEn: "Cafe Espresso",
        labelId: "Kafe Espresso",
        pageBg: "#FAF5EE",
        cardBg: "#FFFFFF",
        border: "#E6D8C7",
        ink: "#261811",
        muted: "#6B5549",
        accent: "#9A3412",
    },
    cobalt: {
        id: "cobalt",
        labelEn: "Studio Cobalt",
        labelId: "Cobalt Studio",
        pageBg: "#EFF6FF",
        cardBg: "#FFFFFF",
        border: "#BFDBFE",
        ink: "#0F172A",
        muted: "#475569",
        accent: "#1D4ED8",
    },
    forest: {
        id: "forest",
        labelEn: "Botanical Forest",
        labelId: "Botanical Forest",
        pageBg: "#F0FDF4",
        cardBg: "#FFFFFF",
        border: "#BBF7D0",
        ink: "#0F291E",
        muted: "#426353",
        accent: "#047857",
    },
    midnight: {
        id: "midnight",
        labelEn: "Midnight Ink",
        labelId: "Tinta Malam",
        pageBg: "#0F1115",
        cardBg: "#171A21",
        border: "#2E3545",
        ink: "#F3F4F6",
        muted: "#B0B7C5",
        accent: "#60A5FA",
    },
};

export const bioItemSchema = z.object({
    id: z.string().trim().min(1).max(40),
    title: z.string().trim().min(1, "Item title is required.").max(80),
    description: z.string().trim().max(180).optional().default(""),
    url: z.string().trim().max(1500).optional().default(""),
    price: z.string().trim().max(32).optional().default(""),
    category: z.string().trim().max(40).optional().default(""),
    highlight: z.boolean().optional().default(false),
});

export const bioPagePayloadSchema = z.object({
    slug: z.string().trim().min(3).max(40),
    mode: z.enum(["bio", "menu"]).default("bio"),
    title: z.string().trim().min(2, "Page title must be at least 2 characters.").max(100),
    subtitle: z.string().trim().max(240).optional().nullable(),
    badge: z.string().trim().max(48).optional().nullable(),
    theme: z.enum(["print-proof", "espresso", "cobalt", "forest", "midnight"]).default("print-proof"),
    accentColor: z
        .string()
        .trim()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .optional()
        .default("#1D4ED8"),
    items: z.array(bioItemSchema).min(1, "Add at least one link or menu item.").max(30),
    isPublished: z.boolean().optional().default(true),
    workspaceId: z.string().trim().max(64).optional().nullable(),
});

export function validateBioSlug(raw, lang = "en") {
    const cleaned = String(raw || "")
        .trim()
        .toLowerCase();
    return validateCustomSlug(cleaned, lang);
}

/**
 * Validates item URLs for Link-in-Bio / Digital Menu blocks.
 * Allows empty URLs (menu items without links), https/http, mailto:, and tel:.
 * Blocks javascript:, data:, and SSRF/internal hosts.
 */
export function validateSafeBioItemUrl(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) return { valid: true, url: "" };

    if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) {
        return { valid: true, url: trimmed };
    }
    if (/^tel:[+0-9()\-\s]{5,24}$/i.test(trimmed)) {
        return { valid: true, url: trimmed };
    }

    const res = validateTargetUrl(trimmed, { allowImplicitHttps: true });
    if (!res.valid) {
        return { valid: false, error: res.error };
    }
    return { valid: true, url: res.url };
}

export function getBioTheme(themeId) {
    return BIO_THEMES[themeId] || BIO_THEMES["print-proof"];
}
