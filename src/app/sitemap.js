import { TOOL_SLUGS } from "@/lib/tool-pages";
import { SITE_UPDATED_ISO } from "@/lib/seo";
import { getCanonicalBaseUrl } from "@/lib/url-validation";

const STATIC_ROUTES = [
    { path: "", priority: 1.0, changeFrequency: "weekly" },
    { path: "/studio", priority: 0.95, changeFrequency: "weekly" },
    { path: "/shorten", priority: 0.95, changeFrequency: "weekly" },
    { path: "/track", priority: 0.9, changeFrequency: "weekly" },
    { path: "/bulk", priority: 0.9, changeFrequency: "monthly" },
    { path: "/qris", priority: 0.9, changeFrequency: "monthly" },
    { path: "/bio", priority: 0.9, changeFrequency: "weekly" },
    { path: "/ai", priority: 0.9, changeFrequency: "weekly" },
    { path: "/use-cases", priority: 0.85, changeFrequency: "monthly" },
    { path: "/pricing", priority: 0.85, changeFrequency: "monthly" },
    { path: "/developers", priority: 0.85, changeFrequency: "monthly" },
    { path: "/security", priority: 0.75, changeFrequency: "monthly" },
    { path: "/about", priority: 0.7, changeFrequency: "monthly" },
    { path: "/privacy", priority: 0.5, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.5, changeFrequency: "yearly" },
    { path: "/report", priority: 0.4, changeFrequency: "yearly" },
];

export default function sitemap() {
    const baseUrl = getCanonicalBaseUrl();
    const lastModified = new Date(SITE_UPDATED_ISO);

    const core = STATIC_ROUTES.map((route) => ({
        url: `${baseUrl}${route.path || "/"}`,
        lastModified,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
    }));

    const tools = TOOL_SLUGS.map((slug) => ({
        url: `${baseUrl}/tools/${slug}`,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.85,
    }));

    return [...core, ...tools];
}
