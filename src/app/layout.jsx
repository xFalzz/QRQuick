import { Darker_Grotesque, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import JsonLd from "@/components/JsonLd";
import { LanguageProvider } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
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
    alternates: {
        canonical: "/",
    },
    title: {
        default: "QRQuick | Print-Ready QR Code Studio, Smart Short Links & AI Tools",
        template: "%s | QRQuick",
    },
    description:
        "Create permanent static QR codes, shorten and route dynamic links with real-time scan analytics, export print-ready standee PDFs, verify QRIS codes, and speed up campaigns with Gemini AI.",
    keywords: [
        "QR Code Generator",
        "Free QR Code Studio",
        "Dynamic QR Code",
        "Smart URL Shortener",
        "QR Click Tracking",
        "Bulk QR Code Generator",
        "QRIS Standee Maker",
        "WiFi QR Code",
        "WhatsApp QR Code",
        "vCard QR Code",
    ],
    authors: [{ name: "QRQuick" }],
    manifest: "/favicon/site.webmanifest",
    icons: {
        icon: [
            { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
            { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        ],
        apple: [{ url: "/favicon/apple-touch-icon.png", sizes: "180x180" }],
    },
    openGraph: {
        title: "QRQuick | Print-Ready QR Code Studio & Smart Short Links",
        description:
            "Generate permanent static QR codes, trackable dynamic short links, bulk CSV packs, verified QRIS standees, and AI-assisted campaigns.",
        url: baseUrl,
        siteName: "QRQuick",
        locale: "en_US",
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "QRQuick | Print-Ready QR Code Studio & Smart Short Links",
        description:
            "Create, customize, verify scannability, shorten links, and export high-resolution PNG, SVG, WEBP, and print PDFs for free.",
    },
    robots: {
        index: true,
        follow: true,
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
                <meta name="color-scheme" content="light dark" />
                <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
                <JsonLd />
            </head>
            <body className="min-h-dvh flex flex-col font-sans antialiased">
                <a
                    href="#main-content"
                    className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--brand-solid)] focus:px-4 focus:py-2 focus:text-white focus:font-semibold"
                >
                    Skip to main content
                </a>
                <LanguageProvider>
                    <SiteHeader />
                    <main id="main-content" className="flex-1">
                        {children}
                    </main>
                    <SiteFooter />
                </LanguageProvider>
            </body>
        </html>
    );
}
