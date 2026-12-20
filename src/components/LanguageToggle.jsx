"use client";

import { useLang } from "./LanguageProvider";

export default function LanguageToggle() {
    const { lang, setLang, pick } = useLang();

    return (
        <div
            role="group"
            aria-label={pick("Language switcher", "Pengalih bahasa")}
            className="inline-flex h-11 items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
        >
            {[
                { code: "en", label: "EN", title: "Switch to English" },
                { code: "id", label: "ID", title: "Ubah ke Bahasa Indonesia" },
            ].map((item) => {
                const active = lang === item.code;
                return (
                    <button
                        key={item.code}
                        type="button"
                        aria-pressed={active}
                        title={item.title}
                        onClick={() => setLang(item.code)}
                        className={`inline-flex h-9 min-w-9 items-center justify-center rounded-md px-2 font-mono text-xs font-semibold transition-colors ${
                            active
                                ? "bg-[var(--brand-solid)] text-white"
                                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        }`}
                    >
                        {item.label}
                    </button>
                );
            })}
        </div>
    );
}
