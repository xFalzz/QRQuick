import QrisWorkspace from "@/features/qris-studio/QrisWorkspace";

export const metadata = {
    title: "QRIS Print-Card Standee Maker | CRC-16 Verified",
    description:
        "Turn your official merchant QRIS into a sharp A6/A5 cashier standee PDF or PNG with automatic EMVCo CRC-16/CCITT-FALSE checksum and byte-for-byte round-trip verification.",
    alternates: { canonical: "/qris" },
};

export default function QrisPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <div className="mb-8">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--status-good)]">
                    EMVCo CRC-16 Verified · 100% Client-Side Privacy
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    QRIS Cashier Standee Maker
                </h1>
                <p className="mt-1.5 max-w-2xl text-base text-[var(--ink-secondary)]">
                    Format an official merchant QRIS into a print-ready A6 or A5 standee card. Your exact EMVCo payment string is verified with CRC-16 and round-trip decoded before export is unlocked.
                </p>
            </div>
            <QrisWorkspace />
        </div>
    );
}
