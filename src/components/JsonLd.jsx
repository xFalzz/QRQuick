import { getCanonicalBaseUrl } from "@/lib/url-validation";

export default function JsonLd() {
    const baseUrl = getCanonicalBaseUrl();
    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "QRQuick",
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Web",
        browserRequirements: "Requires JavaScript and HTML5 Canvas",
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
        },
        featureList: [
            "Permanent static QR codes for 14 payload types (URL, WiFi, vCard, WhatsApp, SMS, Email, Phone, Maps, Calendar Event, Files, Text)",
            "Smart URL Shortener with custom aliases, UTM builder, password gate, click limits, expiry dates, and iOS/Android OS routing",
            "Print-ready export in 2048px PNG, SVG, WEBP, A6 Standee PDF, and A4 12-up Sticker Sheet PDF",
            "Bulk CSV-to-ZIP static QR batch generator (up to 100 codes locally)",
            "EMVCo CRC-16/CCITT-FALSE verified QRIS cashier standee maker",
            "Server-guarded Gemini AI Studio for Photo-to-QR extraction, Brand-DNA styling, and UTM campaign planning",
            "Real-time scan analytics, CSV export, and live browser camera QR scanner",
        ],
        description:
            "Print-ready QR code studio, smart URL shortener, bulk CSV-to-ZIP generator, CRC-16 verified QRIS standee maker, and Gemini AI campaign tools.",
        url: `${baseUrl}/`,
        image: `${baseUrl}/opengraph-image`,
    };

    const safeJson = JSON.stringify(jsonLd).replace(/</g, "\\u003c");

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: safeJson }}
        />
    );
}
