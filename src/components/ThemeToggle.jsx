"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

function getSystemScheme() {
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredScheme() {
    try {
        const val = localStorage.getItem("color-scheme");
        return val === "light" || val === "dark" ? val : null;
    } catch {
        return null;
    }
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
    const renderedScheme = useSyncExternalStore(
        subscribeTheme,
        getThemeSnapshot,
        getServerThemeSnapshot,
    );

    const handleToggle = () => {
        const system = getSystemScheme();
        const target = renderedScheme === "dark" ? "light" : "dark";

        try {
            if (target === system) {
                localStorage.removeItem("color-scheme");
                applySchemeMeta(null);
            } else {
                localStorage.setItem("color-scheme", target);
                applySchemeMeta(target);
            }
        } catch {
            applySchemeMeta(target);
        }

        window.dispatchEvent(new Event("qrquick-theme-change"));
    };

    const nextLabel = renderedScheme === "dark" ? "Switch to light mode" : "Switch to dark mode";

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
