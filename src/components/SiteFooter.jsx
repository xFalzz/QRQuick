import { Mail, Globe } from "lucide-react";

export default function SiteFooter() {
    const year = new Date().getFullYear();

    return (
        <footer className="mt-20 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="space-y-1 text-sm text-[var(--ink-secondary)]">
                    <p className="font-medium text-[var(--ink-primary)]">© {year} QRQuick.</p>
                    <p>&lsquo;QR Code&rsquo; is a registered trademark of DENSO WAVE INCORPORATED.</p>
                </div>

                <div className="flex items-center gap-2">
                    <a
                        href="https://www.linkedin.com/in/qrquick-cooperation/"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="QRQuick on LinkedIn"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    >
                        <Globe className="h-5 w-5" aria-hidden="true" />
                    </a>
                    <a
                        href="mailto:qrquicks@gmail.com"
                        aria-label="Email QRQuick support"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    >
                        <Mail className="h-5 w-5" aria-hidden="true" />
                    </a>
                </div>
            </div>
        </footer>
    );
}
