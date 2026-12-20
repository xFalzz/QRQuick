import { notFound } from "next/navigation";
import { ToolLandingHeader, ToolTipsCard } from "@/components/ToolLandingClient";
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
            <ToolLandingHeader tool={tool} />

            {tool.kind === "shortener" ? (
                <div className="mx-auto mt-8 max-w-6xl px-4 sm:px-6">
                    <ShortenerWorkspace />
                </div>
            ) : (
                <QrWorkspace key={tool.slug} initialType={tool.qrType} initialMode={tool.mode} />
            )}

            <ToolTipsCard tool={tool} />
        </div>
    );
}
