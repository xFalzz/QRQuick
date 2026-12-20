import QrWorkspace from "@/features/qr-studio/QrWorkspace";

export const metadata = {
    title: "QR Studio | Free Print-Ready QR Code Generator",
    description:
        "Design static or trackable dynamic QR codes for URLs, WiFi, WhatsApp, vCards, Events, and files with live scannability verification and 2048px PNG, SVG, and PDF print export.",
    alternates: { canonical: "/studio" },
};

export default async function StudioPage({ searchParams }) {
    const params = await searchParams;
    const type = typeof params?.type === "string" ? params.type : "url";
    const mode = params?.mode === "dynamic" ? "dynamic" : "static";
    const tab = ["studio", "tracking", "history"].includes(params?.tab) ? params.tab : "studio";

    return (
        <div className="pb-10 pt-6">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    Optical Print Proof · 14 QR Types
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    QR Code Studio
                </h1>
                <p className="mt-1.5 max-w-2xl text-base text-[var(--ink-secondary)]">
                    Build permanent static QR codes or editable dynamic short links, verify optical contrast and scannability in real time, and export PNG, vector SVG, WEBP, or print-ready PDFs.
                </p>
            </div>
            <QrWorkspace initialType={type} initialMode={mode} initialTab={tab} />
        </div>
    );
}
