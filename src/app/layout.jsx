import { Darker_Grotesque, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import JsonLd from "@/components/JsonLd";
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
        default: "QRQuick | Free Print-Ready QR Code Studio & Trackable Short Links",
        template: "%s | QRQuick",
    },
    description:
        "Create permanent static QR codes for URLs, WiFi, vCards, WhatsApp, Events, and Text, or turn on dynamic short links for scan analytics. Export crisp 2048px PNG, SVG, or WEBP with no watermark or signup.",
    keywords: [
        "QR Code Generator",
        "Free QR Code Studio",
        "Dynamic QR Code",
        "URL Shortener",
        "QR Click Tracking",
        "WiFi QR Code",
        "WhatsApp QR Code",
        "vCard QR Code",
        "Custom QR Code",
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
        title: "QRQuick | Free Print-Ready QR Code Studio & Short Links",
        description:
            "Generate permanent static QR codes or trackable dynamic short links with custom branding, contrast checks, and high-resolution PNG/SVG export.",
        url: baseUrl,
        siteName: "QRQuick",
        images: [
            {
                url: "/OpenGraphIMG.jpg",
                width: 1260,
                height: 800,
                alt: "QRQuick QR Code Studio Preview",
            },
        ],
        locale: "en_US",
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "QRQuick | Print-Ready QR Code Studio",
        description:
            "Create, customize, verify scannability, and track QR codes for free with high-res PNG, SVG, and WEBP export.",
        images: ["/OpenGraphIMG.jpg"],
    },
    robots: {
        index: true,
        follow: true,
    },
};

const themeInitScript = `try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute("content",s);}}catch(e){}`;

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
                    Skip to QR Studio
                </a>
                {children}
            </body>
        </html>
    );
}
