import { Darker_Grotesque, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import JsonLd from "@/components/JsonLd";
import { LanguageProvider } from "@/components/LanguageProvider";
import { PwaRegistrar } from "@/components/PwaManager";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import SkipLink from "@/components/SkipLink";
import { SITE_NAME } from "@/lib/seo";
import { getCanonicalBaseUrl } from "@/lib/url-validation";
import "./globals.css";

const darkerGrotesque = Darker_Grotesque({
    subsets: ["latin"],
    weight: ["600", "700", "800"],
    variable: "--font-darker-grotesque",
    display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    variable: "--font-plus-jakarta",
    display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    weight: ["400", "500", "600"],
    variable: "--font-jetbrains-mono",
    display: "swap",
});

const baseUrl = getCanonicalBaseUrl();

export const metadata = {
    metadataBase: new URL(baseUrl),
    applicationName: SITE_NAME,
    alternates: {
        canonical: "/",
    },
    title: {
        default: "QRQuick | Print-Ready QR Code Studio, Smart Short Links & QRQuick AI",
        template: "%s | QRQuick",
    },
    description:
        "Create permanent static QR codes, shorten and route dynamic links with real-time scan analytics, export print-ready standee PDFs, verify QRIS codes with CRC-16, and speed up campaigns with QRQuick AI.",
    keywords: [
        "QRQuick",
        "QRQuick AI",
        "QR Code Generator",
        "Free QR Code Studio",
        "Dynamic QR Code",
        "Smart URL Shortener",
        "QR Click Tracking",
        "Bulk QR Code Generator",
        "QRIS Standee Maker",
        "Pembuat QRIS Standee",
        "WiFi QR Code",
        "WhatsApp QR Code",
        "vCard QR Code",
        "Print Ready QR PDF",
    ],
    authors: [{ name: SITE_NAME, url: baseUrl }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    category: "technology",
    icons: {
        icon: [
            { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
            { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        ],
        apple: [{ url: "/favicon/apple-touch-icon.png", sizes: "180x180" }],
    },
    openGraph: {
        title: "QRQuick | Print-Ready QR Code Studio, Smart Short Links & QRQuick AI",
        description:
            "Generate permanent static QR codes, trackable dynamic short links, bulk CSV packs, CRC-16 verified QRIS standees, and QRQuick AI campaigns.",
        url: baseUrl,
        siteName: SITE_NAME,
        locale: "en_US",
        alternateLocale: ["id_ID"],
        type: "website",
        images: [
            {
                url: "/opengraph-image",
                width: 1200,
                height: 630,
                alt: "QRQuick | Optical Print Proof QR Code Studio, Smart Short Links & QRQuick AI",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "QRQuick | Print-Ready QR Code Studio, Smart Short Links & QRQuick AI",
        description:
            "Create, customize, verify scannability, shorten links, and export high-resolution PNG, SVG, WEBP, and print PDFs for free with QRQuick.",
        images: ["/opengraph-image"],
    },
    robots: {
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

const themeInitScript = `try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute("content",s);}var l=localStorage.getItem("qrquick_lang_v1");if(l==="en"||l==="id"){document.documentElement.lang=l;}}catch(e){}`;

export default function RootLayout({ children }) {
    return (
        <html
            lang="en"
            className={`${darkerGrotesque.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
            suppressHydrationWarning
        >
            <head>
                <meta name="color-scheme" content="light dark" suppressHydrationWarning />
                <meta name="theme-color" content="#1D4ED8" />
                <link rel="alternate" type="text/plain" title="QRQuick LLMs Summary" href="/llms.txt" />
                <link rel="alternate" type="text/plain" title="QRQuick LLMs Full Spec" href="/llms-full.txt" />
                <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
                <JsonLd />
            </head>
            <body className="min-h-dvh flex flex-col font-sans antialiased">
                <LanguageProvider>
                    <SkipLink />
                    <SiteHeader />
                    <main id="main-content" className="flex-1">
                        {children}
                    </main>
                    <SiteFooter />
                    <PwaRegistrar />
                </LanguageProvider>
                {process.env.VERCEL === "1" ? (
                    <>
                        <Analytics />
                        <SpeedInsights />
                    </>
                ) : null}
            </body>
        </html>
    );
}
