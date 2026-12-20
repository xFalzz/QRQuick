import { getCanonicalBaseUrl } from "@/lib/url-validation";

const PRIVATE_PATHS = ["/api/", "/dashboard", "/admin", "/login", "/register", "/forgot-password", "/reset-password", "/invite"];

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
