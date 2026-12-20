import { getCanonicalBaseUrl } from "@/lib/url-validation";

export default function robots() {
    const baseUrl = getCanonicalBaseUrl();
    return {
        rules: [
            {
                userAgent: "*",
                allow: "/",
                disallow: ["/api/"],
            },
        ],
        sitemap: `${baseUrl}/sitemap.xml`,
    };
}
