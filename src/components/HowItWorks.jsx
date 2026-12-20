import { CheckCircle2, Printer, ShieldCheck, SlidersHorizontal } from "lucide-react";

export default function HowItWorks() {
    return (
        <section id="how-it-works" className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
                <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                    Built for clear choices: permanent static or trackable dynamic
                </h2>
                <p className="mt-2 text-base leading-relaxed text-[var(--ink-secondary)]">
                    QRQuick never wraps your URL in a hidden redirect. Pick permanent offline encoding when longevity matters, or enable dynamic short links when you need click stats and editable destinations.
                </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                    <div className="flex items-center justify-between gap-3">
                        <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            Static QR Codes
                        </h3>
                        <span className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--ink-secondary)]">
                            Direct payload
                        </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                        Your destination, WiFi credentials, vCard contact, WhatsApp link, or event details are encoded directly into the QR pattern in your browser.
                    </p>
                    <ul className="mt-4 space-y-2.5 text-sm text-[var(--ink-primary)]">
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                            <span>Never expires and keeps working even offline (ideal for WiFi, menus, and vCards).</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                            <span>Zero server storage: WiFi passwords and personal contact fields never leave your device.</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                            <span>No forced QRQuick watermark or scan ads.</span>
                        </li>
                    </ul>
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                    <div className="flex items-center justify-between gap-3">
                        <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            Dynamic Short Links
                        </h3>
                        <span className="rounded-md bg-[var(--brand-tint)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                            Opt-in tracking
                        </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                        Available for web URLs, cloud files, and app links. Encodes a compact QRQuick short URL for cleaner print density and campaign measurement.
                    </p>
                    <ul className="mt-4 space-y-2.5 text-sm text-[var(--ink-primary)]">
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <span>Fast server-side HTTP 307 redirect with scan counts, unique visitors, device, browser, and country breakdown.</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <span>Custom short aliases and built-in UTM campaign tags for print posters and events.</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <span>Update destination URLs, pause, or delete links anytime using your browser&apos;s private edit token.</span>
                        </li>
                    </ul>
                </div>
            </div>

            <dl className="mt-6 grid grid-cols-1 divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="flex items-start gap-3 p-5">
                    <Printer className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                    <div>
                        <dt className="text-sm font-semibold text-[var(--ink-primary)]">Print-ready exports</dt>
                        <dd className="mt-1 text-sm text-[var(--ink-secondary)]">
                            Download sharp 512px, 1024px, or 2048px PNG/WEBP, scalable SVG, or copy straight to clipboard.
                        </dd>
                    </div>
                </div>
                <div className="flex items-start gap-3 p-5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                    <div>
                        <dt className="text-sm font-semibold text-[var(--ink-primary)]">Scannability verification</dt>
                        <dd className="mt-1 text-sm text-[var(--ink-secondary)]">
                            Automatic WCAG contrast warnings and live decoder verification confirm your QR scans before you print.
                        </dd>
                    </div>
                </div>
                <div className="flex items-start gap-3 p-5">
                    <SlidersHorizontal className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                    <div>
                        <dt className="text-sm font-semibold text-[var(--ink-primary)]">Local workspace history</dt>
                        <dd className="mt-1 text-sm text-[var(--ink-secondary)]">
                            Your recently created codes and dynamic edit tokens stay saved in your browser with no forced account.
                        </dd>
                    </div>
                </div>
            </dl>
        </section>
    );
}
