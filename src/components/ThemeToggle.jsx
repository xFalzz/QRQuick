"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useLang } from "./LanguageProvider";

let memorySchemeFallback = null;

function getSystemScheme() {
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredScheme() {
    try {
        const val = localStorage.getItem("color-scheme");
        if (val === "light" || val === "dark") return val;
    } catch {
        // fallback to in-memory preference when storage is blocked
    }
    return memorySchemeFallback === "light" || memorySchemeFallback === "dark" ? memorySchemeFallback : null;
}

function applySchemeMeta(stored) {
    if (typeof document === "undefined") return;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
        meta.setAttribute("content", stored || "light dark");
    }
}

function subscribeTheme(onChange) {
    if (typeof window === "undefined") return () => {};
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleEvent = () => {
        applySchemeMeta(readStoredScheme());
        onChange();
    };
    media.addEventListener("change", handleEvent);
    window.addEventListener("storage", handleEvent);
    window.addEventListener("qrquick-theme-change", handleEvent);
    return () => {
        media.removeEventListener("change", handleEvent);
        window.removeEventListener("storage", handleEvent);
        window.removeEventListener("qrquick-theme-change", handleEvent);
    };
}

function getThemeSnapshot() {
    return readStoredScheme() ?? getSystemScheme();
}

function getServerThemeSnapshot() {
    return "light";
}

export default function ThemeToggle() {
    const { pick } = useLang();
    const renderedScheme = useSyncExternalStore(
        subscribeTheme,
        getThemeSnapshot,
        getServerThemeSnapshot,
    );

    useEffect(() => {
        applySchemeMeta(readStoredScheme());
    }, [renderedScheme]);

    const handleToggle = () => {
        const system = getSystemScheme();
        const target = renderedScheme === "dark" ? "light" : "dark";
        const storedValue = target === system ? null : target;
        memorySchemeFallback = storedValue;

        try {
            if (storedValue === null) {
                localStorage.removeItem("color-scheme");
            } else {
                localStorage.setItem("color-scheme", storedValue);
            }
        } catch {
            // rely on memorySchemeFallback
        }

        applySchemeMeta(storedValue);
        window.dispatchEvent(new Event("qrquick-theme-change"));
    };

    const nextLabel =
        renderedScheme === "dark"
            ? pick("Switch to light mode", "Ubah ke mode terang")
            : pick("Switch to dark mode", "Ubah ke mode gelap");

    return (
        <button
            type="button"
            onClick={handleToggle}
            aria-label={nextLabel}
            title={nextLabel}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
            {renderedScheme === "dark" ? (
                <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
                <Moon className="h-5 w-5" aria-hidden="true" />
            )}
        </button>
    );
}
