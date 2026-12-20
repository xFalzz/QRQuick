import { getCanonicalBaseUrl } from "@/lib/url-validation";
import { SITE_EMAIL, SITE_GITHUB, SITE_NAME, SITE_UPDATED_ISO } from "@/lib/seo";

export default function JsonLd() {
    const baseUrl = getCanonicalBaseUrl();
    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Organization",
                "@id": `${baseUrl}/#organization`,
                name: SITE_NAME,
                url: `${baseUrl}/`,
                logo: {
                    "@type": "ImageObject",
                    url: `${baseUrl}/favicon/apple-touch-icon.png`,
                    width: 180,
                    height: 180,
                },
                email: `mailto:${SITE_EMAIL}`,
                sameAs: [SITE_GITHUB, "https://www.linkedin.com/in/qrquick-cooperation/"],
                description:
                    "QRQuick builds print-ready Optical Print Proof QR code tools, smart dynamic URL shorteners, EMVCo CRC-16 verified QRIS cashier standees, and account-protected QRQuick AI workflows.",
            },
            {
                "@type": "WebSite",
                "@id": `${baseUrl}/#website`,
                url: `${baseUrl}/`,
                name: SITE_NAME,
                alternateName: ["QRQuick Studio", "QRQuick AI"],
                inLanguage: ["en", "id"],
                publisher: { "@id": `${baseUrl}/#organization` },
            },
            {
                "@type": "WebApplication",
                "@id": `${baseUrl}/#software`,
                name: SITE_NAME,
                url: `${baseUrl}/`,
                image: `${baseUrl}/opengraph-image`,
                applicationCategory: "UtilitiesApplication",
                applicationSubCategory: "QR Code Generator & Smart URL Shortener",
                operatingSystem: "Web, iOS, Android, Windows, macOS",
                browserRequirements: "Requires modern web browser with HTML5 Canvas support",
                inLanguage: ["en", "id"],
                isAccessibleForFree: true,
                dateModified: SITE_UPDATED_ISO,
                creator: { "@id": `${baseUrl}/#organization` },
                publisher: { "@id": `${baseUrl}/#organization` },
                offers: {
                    "@type": "Offer",
                    price: "0",
                    priceCurrency: "USD",
                    availability: "https://schema.org/InStock",
                },
                featureList: [
                    "Permanent offline static QR codes for 14 payload types (URL, WiFi, vCard, WhatsApp, SMS, Email, Phone, Maps, Calendar Event, PDF, Google Drive, App Store, Image, Text)",
                    "Smart URL Shortener with custom aliases, UTM campaign builder, password gate, atomic click limits, expiry dates, iOS/Android OS routing, and automated anti-phishing screening",
                    "Print-ready Optical Print Proof export in 2048px PNG, vector SVG, WEBP, A6 Standee PDF, and A4 12-up Sticker Sheet PDF with live scannability check",
                    "Bulk CSV-to-ZIP static (100 offline) and dynamic trackable (50 cloud-synced) QR batch generator",
                    "EMVCo CRC-16/CCITT-FALSE verified QRIS cashier standee maker with byte-for-byte round-trip verification",
                    "Lightweight Link-in-Bio and Digital QR Menu builder hosted at /u/{slug} with automatic print QR codes and installable PWA support",
                    "Account-protected QRQuick AI Studio with PostgreSQL-persistent daily quotas",
                    "Team Workspaces with RBAC (ADMIN/EDITOR/VIEWER), Campaign Folders, SHA-256 Scoped API Keys, REST API v1, and Hosted MCP Server at /api/mcp",
                ],
                description:
                    "QRQuick is an ad-free, print-ready QR code studio, smart URL shortener, bulk CSV-to-ZIP generator, CRC-16 verified QRIS standee maker, and QRQuick AI campaign platform.",
            },
        ],
    };

    const safeJson = JSON.stringify(jsonLd).replace(/</g, "\\u003c");

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: safeJson }}
        />
    );
}
