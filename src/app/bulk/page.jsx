import BulkQrWorkspace from "@/features/bulk-qr/BulkQrWorkspace";

export const metadata = {
    title: "Bulk CSV-to-ZIP QR Code Generator",
    description:
        "Generate up to 100 static print-ready PNG or vector SVG QR codes from a CSV list and export a structured ZIP pack privately in your browser.",
    alternates: { canonical: "/bulk" },
};

export default function BulkPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <div className="mb-8">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    Batch Production · 100% Client-Side ZIP
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    Bulk CSV-to-ZIP QR Generator
                </h1>
                <p className="mt-1.5 max-w-2xl text-base text-[var(--ink-secondary)]">
                    Create table menus, event badges, asset inventory labels, or packaging codes in seconds. Every QR code is rendered locally and packed with a manifest CSV.
                </p>
            </div>
            <BulkQrWorkspace />
        </div>
    );
}
