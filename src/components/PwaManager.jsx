"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useLang } from "./LanguageProvider";

let deferredPromptEvent = null;
const listeners = new Set();

function notifyListeners() {
    for (const fn of listeners) fn();
}

export function PwaRegistrar() {
    useEffect(() => {
        if (typeof window === "undefined") return;

        if ("serviceWorker" in navigator) {
            navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
                // Non-blocking PWA registration
            });
        }

        const onBeforeInstall = (event) => {
            event.preventDefault();
            deferredPromptEvent = event;
            notifyListeners();
        };

        const onInstalled = () => {
            deferredPromptEvent = null;
            notifyListeners();
        };

        window.addEventListener("beforeinstallprompt", onBeforeInstall);
        window.addEventListener("appinstalled", onInstalled);

        return () => {
            window.removeEventListener("beforeinstallprompt", onBeforeInstall);
            window.removeEventListener("appinstalled", onInstalled);
        };
    }, []);

    return null;
}

export function PwaInstallButton() {
    const { pick } = useLang();
    const [canInstall, setCanInstall] = useState(Boolean(deferredPromptEvent));
    const [installing, setInstalling] = useState(false);

    useEffect(() => {
        const sync = () => setCanInstall(Boolean(deferredPromptEvent));
        listeners.add(sync);
        sync();
        return () => {
            listeners.delete(sync);
        };
    }, []);

    if (!canInstall) return null;

    const handleInstall = async () => {
        if (!deferredPromptEvent) return;
        setInstalling(true);
        try {
            deferredPromptEvent.prompt();
            await deferredPromptEvent.userChoice;
        } catch {
            // ignore dismissed prompt
        } finally {
            deferredPromptEvent = null;
            notifyListeners();
            setInstalling(false);
        }
    };

    return (
        <button
            type="button"
            disabled={installing}
            onClick={handleInstall}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--brand-solid)] bg-[var(--brand-tint)] px-3 text-xs font-semibold text-[var(--brand-accent)] transition-colors hover:bg-[var(--brand-solid)] hover:text-white disabled:opacity-50"
        >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {pick("Install App (PWA)", "Pasang Aplikasi (PWA)")}
        </button>
    );
}
