import AiStudioWorkspace from "@/features/ai-studio/AiStudioWorkspace";

export const metadata = {
    title: "Gemini AI Studio | Photo-to-QR, Brand-DNA Styler & UTM Campaign Planner",
    description:
        "Extract vCard, WiFi, and Event QR codes from photos, generate contrast-verified brand palettes, and plan multi-channel UTM campaigns safely with server-guarded Gemini AI.",
    alternates: { canonical: "/ai" },
};

export default function AiStudioPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <div className="mb-8">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    Powered by Gemini AI · Strict Server Guardrails
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    QRQuick AI Studio
                </h1>
                <p className="mt-1.5 max-w-2xl text-base text-[var(--ink-secondary)]">
                    Turn photos into ready-to-print QR data, generate contrast-verified brand palettes, and draft multi-channel UTM short-link plans with strict server-side quotas and zero BYOK risk.
                </p>
            </div>
            <AiStudioWorkspace />
        </div>
    );
}
