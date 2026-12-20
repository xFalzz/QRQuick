import { getCanonicalBaseUrl } from "@/lib/url-validation";

export default function sitemap() {
    const baseUrl = getCanonicalBaseUrl();
    return [
        {
            url: baseUrl,
            lastModified: new Date("2026-12-20T00:00:00.000Z"),
            changeFrequency: "monthly",
            priority: 1,
        },
    ];
}
