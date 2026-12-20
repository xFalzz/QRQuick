import { getCanonicalBaseUrl } from "@/lib/url-validation";

const PRIVATE_PATHS = ["/api/", "/dashboard", "/login", "/register"];

export default function robots() {
    const baseUrl = getCanonicalBaseUrl();
    return {
        rules: [
            // Search & AI answer/citation engines explicitly welcomed across all public pages
            {
                userAgent: [
                    "Googlebot",
                    "Bingbot",
                    "Applebot",
                    "OAI-SearchBot",
                    "ChatGPT-User",
                    "PerplexityBot",
                    "Claude-SearchBot",
                    "Claude-User",
                ],
                allow: "/",
                disallow: PRIVATE_PATHS,
            },
            {
                userAgent: "*",
                allow: "/",
                disallow: PRIVATE_PATHS,
            },
        ],
        sitemap: `${baseUrl}/sitemap.xml`,
        host: baseUrl,
    };
}
