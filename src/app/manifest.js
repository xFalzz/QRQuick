export default function manifest() {
    return {
        name: "QRQuick | Optical Print Proof QR Studio & Smart Links",
        short_name: "QRQuick",
        description:
            "Print-ready QR code studio, smart dynamic URL shortener, bulk CSV-to-ZIP packager, EMVCo CRC-16 verified QRIS standee maker, and QRQuick AI.",
        start_url: "/",
        display: "standalone",
        background_color: "#F7F6F2",
        theme_color: "#1D4ED8",
        categories: ["utilities", "productivity", "business"],
        icons: [
            {
                src: "/favicon/android-chrome-192x192.png",
                sizes: "192x192",
                type: "image/png",
            },
            {
                src: "/favicon/android-chrome-512x512.png",
                sizes: "512x512",
                type: "image/png",
            },
            {
                src: "/favicon/apple-touch-icon.png",
                sizes: "180x180",
                type: "image/png",
            },
        ],
    };
}
