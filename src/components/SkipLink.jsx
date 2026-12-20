"use client";

import { useLang } from "./LanguageProvider";

export default function SkipLink() {
    const { pick } = useLang();
    return (
        <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--brand-solid)] focus:px-4 focus:py-2 focus:font-semibold focus:text-white"
        >
            {pick("Skip to main content", "Langsung ke konten utama")}
        </a>
    );
}
