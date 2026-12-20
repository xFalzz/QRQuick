import { getCanonicalBaseUrl } from "./url-validation";

export const SITE_NAME = "QRQuick";
export const SITE_TAGLINE = "Optical Print Proof QR Studio, Smart Short Links & QRQuick AI";
export const SITE_EMAIL = "qrquicks@gmail.com";
export const SITE_GITHUB = "https://github.com/xFalzz/QRQuick";
export const SITE_UPDATED_ISO = "2026-12-20T00:00:00.000Z";

const BASE_KEYWORDS = [
    "QRQuick",
    "QRQuick AI",
    "QR Code Generator",
    "Dynamic QR Code",
    "Smart URL Shortener",
    "QRIS Standee Maker",
];

/**
 * Builds complete, consistent Next.js Metadata for SEO, OpenGraph, Twitter Cards, and AI Search indexing.
 */
export function buildPageMetadata({
    title,
    description,
    path = "/",
    keywords = [],
    noIndex = false,
}) {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const fullTitle = title.includes("QRQuick") ? title : `${title} | QRQuick`;
    const mergedKeywords = Array.from(new Set([...keywords, ...BASE_KEYWORDS]));

    return {
        title,
        description,
        keywords: mergedKeywords,
        alternates: {
            canonical: cleanPath,
        },
        openGraph: {
            title: fullTitle,
            description,
            url: cleanPath,
            siteName: SITE_NAME,
            type: "website",
            locale: "en_US",
            alternateLocale: ["id_ID"],
            images: [
                {
                    url: "/opengraph-image",
                    width: 1200,
                    height: 630,
                    alt: fullTitle,
                },
            ],
        },
        twitter: {
            card: "summary_large_image",
            title: fullTitle,
            description,
            images: ["/opengraph-image"],
        },
        robots: noIndex
            ? { index: false, follow: false }
            : {
                  index: true,
                  follow: true,
                  googleBot: {
                      index: true,
                      follow: true,
                      "max-image-preview": "large",
                      "max-snippet": -1,
                      "max-video-preview": -1,
                  },
              },
    };
}

/**
 * Generates an Entity-linked WebPage + BreadcrumbList JSON-LD graph for subpages.
 */
export function buildPageGraph({ name, description, path, breadcrumbs = [] }) {
    const baseUrl = getCanonicalBaseUrl();
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const pageUrl = `${baseUrl}${cleanPath}`;

    const crumbItems = [
        { name: "Home", path: "/" },
        ...breadcrumbs,
    ];

    const breadcrumbId = `${pageUrl}#breadcrumb`;

    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "@id": `${pageUrl}#webpage`,
                url: pageUrl,
                name,
                description,
                inLanguage: ["en", "id"],
                isPartOf: { "@id": `${baseUrl}/#website` },
                about: { "@id": `${baseUrl}/#software` },
                breadcrumb: { "@id": breadcrumbId },
                dateModified: SITE_UPDATED_ISO,
            },
            {
                "@type": "BreadcrumbList",
                "@id": breadcrumbId,
                itemListElement: crumbItems.map((item, idx) => ({
                    "@type": "ListItem",
                    position: idx + 1,
                    name: item.name,
                    item: `${baseUrl}${item.path.startsWith("/") ? item.path : `/${item.path}`}`,
                })),
            },
        ],
    };
}
