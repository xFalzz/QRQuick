import { notFound } from "next/navigation";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import QrWorkspace from "@/features/qr-studio/QrWorkspace";
import ShortenerWorkspace from "@/features/url-shortener/ShortenerWorkspace";
import { TOOL_PAGES, TOOL_SLUGS } from "@/lib/tool-pages";

export function generateStaticParams() {
    return TOOL_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const tool = TOOL_PAGES[slug];
    if (!tool) return {};
    return {
        title: tool.title,
        description: tool.description,
        alternates: { canonical: `/tools/${tool.slug}` },
    };
}

export default async function ToolLandingPage({ params }) {
    const { slug } = await params;
    const tool = TOOL_PAGES[slug];
    if (!tool) notFound();

    return (
        <div className="pb-14 pt-8">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <nav aria-label="Breadcrumb" className="mb-3 text-xs text-[var(--ink-secondary)]">
                    <Link href="/" className="hover:text-[var(--brand-accent)]">
                        Home
                    </Link>
                    <span className="mx-2">/</span>
                    <span className="font-medium text-[var(--ink-primary)]">{tool.heading}</span>
                </nav>

                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    {tool.badge}
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    {tool.heading}
                </h1>
                <p className="mt-2 max-w-2xl text-base leading-relaxed text-[var(--ink-secondary)]">
                    {tool.intro}
                </p>
            </div>

            {tool.kind === "shortener" ? (
                <div className="mx-auto mt-8 max-w-6xl px-4 sm:px-6">
                    <ShortenerWorkspace />
                </div>
            ) : (
                <QrWorkspace initialType={tool.qrType} initialMode={tool.mode} />
            )}

            {/* Practical Print & Usage Tips */}
            <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                        Best practices for printing and sharing
                    </h2>
                    <ul className="mt-4 space-y-2.5 text-sm text-[var(--ink-primary)]">
                        {tool.tips.map((tip) => (
                            <li key={tip} className="flex items-start gap-2.5">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                                <span>{tip}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </div>
    );
}
