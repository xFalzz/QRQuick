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
            "Permanent static QR codes for URLs, WiFi, vCard, WhatsApp, SMS, Email, Phone, Maps, Calendar Events, and Plain Text",
            "Optional dynamic short links with fast server-side redirect and scan analytics",
            "Custom QR styling with presets, colors, custom logo upload, CTA frames, and real-time scannability verification",
            "High-resolution PNG (up to 2048px), SVG, WEBP export, and one-click clipboard copy",
            "Built-in QR code lookup via short code, uploaded image, or live camera scanner",
        ],
        description:
            "Generate permanent static QR codes or trackable dynamic short links with print-ready high-resolution PNG, SVG, and WEBP export. Free, ad-free, and no signup required.",
        url: `${baseUrl}/`,
        image: `${baseUrl}/OpenGraphIMG.jpg`,
    };

    const safeJson = JSON.stringify(jsonLd).replace(/</g, "\\u003c");

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: safeJson }}
        />
    );
}
