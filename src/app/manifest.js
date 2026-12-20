export default function manifest() {
    return {
        id: "/",
        name: "QRQuick | Optical Print Proof QR Studio & Smart Links",
        short_name: "QRQuick",
        description:
            "Print-ready QR code studio, smart dynamic URL shortener, bulk static & dynamic CSV-to-ZIP packager, CRC-16 verified QRIS standee maker, Link-in-Bio & Digital Menu builder, and QRQuick AI.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait-primary",
        background_color: "#F7F6F2",
        theme_color: "#1D4ED8",
        categories: ["utilities", "productivity", "business"],
        shortcuts: [
            {
                name: "QR Studio",
                short_name: "Studio",
                url: "/studio",
            },
            {
                name: "Smart Shortener",
                short_name: "Shortener",
                url: "/shorten",
            },
            {
                name: "Bio & Digital Menu",
                short_name: "Bio Menu",
                url: "/bio",
            },
            {
                name: "QRIS Standee",
                short_name: "QRIS",
                url: "/qris",
            },
        ],
        icons: [
            {
                src: "/favicon/android-chrome-192x192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "any maskable",
            },
            {
                src: "/favicon/android-chrome-512x512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any maskable",
            },
            {
                src: "/favicon/apple-touch-icon.png",
                sizes: "180x180",
                type: "image/png",
            },
        ],
    };
}
