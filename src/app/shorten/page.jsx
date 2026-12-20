import ShortenerWorkspace from "@/features/url-shortener/ShortenerWorkspace";

export const metadata = {
    title: "Smart URL Shortener | Custom Alias, Device Routing & Password Gate",
    description:
        "Shorten long URLs with custom aliases, UTM builders, expiration dates, click caps, password protection, and iOS/Android smart device routing.",
    alternates: { canonical: "/shorten" },
};

export default function ShortenPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <div className="mb-8">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    Smart Link Shortener · iOS / Android Routing
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    Smart URL Shortener
                </h1>
                <p className="mt-1.5 max-w-2xl text-base text-[var(--ink-secondary)]">
                    Create clean, memorable short links with custom aliases, UTM campaign tags, password gates, click limits, and automatic iOS/Android app store routing.
                </p>
            </div>
            <ShortenerWorkspace />
        </div>
    );
}
