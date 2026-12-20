import { after } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Sparkles, UtensilsCrossed } from "lucide-react";
import { getBioTheme, validateSafeBioItemUrl } from "@/lib/bio-schemas";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { isValidShortCodeParam } from "@/lib/url-validation";

export const dynamic = "force-dynamic";

async function loadPublicBioPage(slug) {
    if (!isDatabaseConfigured() || !isValidShortCodeParam(slug)) return null;
    try {
        return await getPrisma().bioPage.findUnique({
            where: { slug: slug.toLowerCase() },
        });
    } catch {
        return null;
    }
}

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const page = await loadPublicBioPage(slug);
    if (!page || !page.isPublished) {
        return {
            title: "Page Not Found | QRQuick",
            robots: { index: false, follow: false },
        };
    }

    return {
        title: `${page.title} | QRQuick`,
        description: page.subtitle || `${page.title} | ${page.mode === "menu" ? "Digital Menu" : "Link Hub"} powered by QRQuick.`,
        alternates: { canonical: `/u/${page.slug}` },
    };
}

export default async function PublicBioPage({ params }) {
    const { slug } = await params;
    const page = await loadPublicBioPage(slug);

    if (!page || !page.isPublished) {
        notFound();
    }

    after(async () => {
        try {
            await getPrisma().bioPage.update({
                where: { id: page.id },
                data: { views: { increment: 1 } },
            });
        } catch {
            // non-blocking view counter
        }
    });

    const theme = getBioTheme(page.theme);
    const rawItems = Array.isArray(page.items) ? page.items : [];
    const safeItems = rawItems.map((item, idx) => {
        const checked = validateSafeBioItemUrl(item?.url || "");
        return {
            id: String(item?.id || `item-${idx}`),
            title: String(item?.title || ""),
            description: String(item?.description || ""),
            price: String(item?.price || ""),
            category: String(item?.category || ""),
            highlight: Boolean(item?.highlight),
            url: checked.valid ? checked.url : "",
        };
    });

    const isMenu = page.mode === "menu";
    const groupedMenu = new Map();
    if (isMenu) {
        for (const item of safeItems) {
            const cat = item.category || "Featured";
            if (!groupedMenu.has(cat)) groupedMenu.set(cat, []);
            groupedMenu.get(cat).push(item);
        }
    }

    return (
        <div
            className="min-h-[82vh] px-4 py-10 sm:px-6 sm:py-14"
            style={{ backgroundColor: theme.pageBg, color: theme.ink }}
        >
            <article className="mx-auto max-w-lg">
                {/* Header Card */}
                <header
                    className="rounded-2xl border p-6 text-center shadow-xs sm:p-8"
                    style={{ backgroundColor: theme.cardBg, borderColor: theme.border }}
                >
                    {page.badge ? (
                        <span
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold"
                            style={{
                                backgroundColor: `${page.accentColor || theme.accent}18`,
                                color: page.accentColor || theme.accent,
                            }}
                        >
                            {isMenu ? (
                                <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {page.badge}
                        </span>
                    ) : null}

                    <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight sm:text-4xl">
                        {page.title}
                    </h1>
                    {page.subtitle ? (
                        <p className="mt-2 text-sm leading-relaxed" style={{ color: theme.muted }}>
                            {page.subtitle}
                        </p>
                    ) : null}
                </header>

                {/* Content Blocks */}
                {isMenu ? (
                    <div className="mt-6 space-y-6">
                        {Array.from(groupedMenu.entries()).map(([category, items]) => (
                            <section key={category} className="space-y-2.5">
                                <h2
                                    className="px-1 font-mono text-xs font-bold uppercase tracking-wider"
                                    style={{ color: theme.muted }}
                                >
                                    {category}
                                </h2>
                                <div className="space-y-2.5">
                                    {items.map((item) => {
                                        const cardBody = (
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h3 className="text-base font-bold leading-snug">{item.title}</h3>
                                                        {item.highlight ? (
                                                            <span
                                                                className="rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white"
                                                                style={{ backgroundColor: page.accentColor || theme.accent }}
                                                            >
                                                                Best
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                    {item.description ? (
                                                        <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.muted }}>
                                                            {item.description}
                                                        </p>
                                                    ) : null}
                                                </div>
                                                {item.price ? (
                                                    <span
                                                        className="shrink-0 font-mono text-sm font-bold tabular-nums"
                                                        style={{ color: page.accentColor || theme.accent }}
                                                    >
                                                        {item.price}
                                                    </span>
                                                ) : null}
                                            </div>
                                        );

                                        return item.url ? (
                                            <a
                                                key={item.id}
                                                href={item.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="block rounded-xl border p-4 transition-transform hover:-translate-y-0.5"
                                                style={{ backgroundColor: theme.cardBg, borderColor: theme.border }}
                                            >
                                                {cardBody}
                                            </a>
                                        ) : (
                                            <div
                                                key={item.id}
                                                className="rounded-xl border p-4"
                                                style={{ backgroundColor: theme.cardBg, borderColor: theme.border }}
                                            >
                                                {cardBody}
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                ) : (
                    <div className="mt-6 space-y-3">
                        {safeItems.map((item) => {
                            const accent = page.accentColor || theme.accent;
                            const isFeatured = item.highlight;
                            const content = (
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-bold sm:text-base">{item.title}</p>
                                        {item.description ? (
                                            <p
                                                className="mt-0.5 truncate text-xs"
                                                style={{ color: isFeatured ? "rgba(255,255,255,0.85)" : theme.muted }}
                                            >
                                                {item.description}
                                            </p>
                                        ) : null}
                                    </div>
                                    {item.url ? <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                                </div>
                            );

                            const style = isFeatured
                                ? { backgroundColor: accent, borderColor: accent, color: "#FFFFFF" }
                                : { backgroundColor: theme.cardBg, borderColor: theme.border, color: theme.ink };

                            return item.url ? (
                                <a
                                    key={item.id}
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block min-h-14 rounded-xl border px-5 py-3.5 shadow-2xs transition-transform hover:-translate-y-0.5"
                                    style={style}
                                >
                                    {content}
                                </a>
                            ) : (
                                <div key={item.id} className="rounded-xl border px-5 py-3.5" style={style}>
                                    {content}
                                </div>
                            );
                        })}
                    </div>
                )}

                <footer className="mt-10 text-center text-xs" style={{ color: theme.muted }}>
                    <Link href="/bio" className="font-mono hover:underline">
                        Built with QRQuick Bio &amp; Digital Menu
                    </Link>
                </footer>
            </article>
        </div>
    );
}
