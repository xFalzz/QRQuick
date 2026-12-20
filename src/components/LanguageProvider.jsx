"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { DEFAULT_LANG, SUPPORTED_LANGS, TRANSLATIONS } from "@/lib/i18n";

const STORAGE_KEY = "qrquick_lang_v1";
const LanguageContext = createContext({
    lang: DEFAULT_LANG,
    setLang: () => {},
    toggleLang: () => {},
    t: TRANSLATIONS.en,
    pick: (en) => en,
});

function readStoredLang() {
    if (typeof window === "undefined") return DEFAULT_LANG;
    try {
        const val = localStorage.getItem(STORAGE_KEY);
        return SUPPORTED_LANGS.includes(val) ? val : DEFAULT_LANG;
    } catch {
        return DEFAULT_LANG;
    }
}

function subscribeLang(onChange) {
    if (typeof window === "undefined") return () => {};
    const handleStorage = (e) => {
        if (!e.key || e.key === STORAGE_KEY) onChange();
    };
    window.addEventListener("qrquick-lang-change", onChange);
    window.addEventListener("storage", handleStorage);
    return () => {
        window.removeEventListener("qrquick-lang-change", onChange);
        window.removeEventListener("storage", handleStorage);
    };
}

export function LanguageProvider({ children }) {
    const lang = useSyncExternalStore(subscribeLang, readStoredLang, () => DEFAULT_LANG);

    const setLang = useCallback((nextLang) => {
        const normalized = SUPPORTED_LANGS.includes(nextLang) ? nextLang : DEFAULT_LANG;
        try {
            localStorage.setItem(STORAGE_KEY, normalized);
        } catch {
            // ignore storage errors
        }
        if (typeof document !== "undefined") {
            document.documentElement.lang = normalized;
        }
        if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("qrquick-lang-change"));
        }
    }, []);

    const toggleLang = useCallback(() => {
        setLang(lang === "en" ? "id" : "en");
    }, [lang, setLang]);

    const value = useMemo(
        () => ({
            lang,
            setLang,
            toggleLang,
            t: TRANSLATIONS[lang] || TRANSLATIONS.en,
            pick: (enText, idText) => (lang === "id" ? idText : enText),
        }),
        [lang, setLang, toggleLang],
    );

    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
    return useContext(LanguageContext);
}
