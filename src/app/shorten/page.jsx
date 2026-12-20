import PageHeader from "@/components/PageHeader";
import PageSchema from "@/components/PageSchema";
import ShortenerWorkspace from "@/features/url-shortener/ShortenerWorkspace";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Smart URL Shortener | Custom Alias, OS Routing & Password Gate",
    description:
        "Shorten long URLs with custom aliases, UTM campaign tags, expiration dates, atomic click caps, scrypt password protection, and automatic iOS/Android smart device routing.",
    path: "/shorten",
    keywords: ["Smart URL Shortener", "Custom Short Link", "Password Protected Link", "iOS Android Device Routing", "UTM Link Builder"],
});

export default function ShortenPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageSchema
                name="QRQuick Smart URL Shortener"
                description="Free smart URL shortener with custom aliases, UTM builder, password gate, click limits, expiry scheduling, iOS/Android routing, and companion QR code."
                path="/shorten"
                breadcrumbs={[{ name: "Smart Shortener", path: "/shorten" }]}
            />
            <PageHeader
                containerClass="mb-8"
                badge={["QRQuick Smart Shortener · iOS / Android Routing", "QRQuick Pemendek Cerdas · Routing iOS / Android"]}
                title={["Smart URL Shortener", "Pemendek URL Cerdas"]}
                description={[
                    "Create clean, memorable short links with custom aliases, UTM campaign tags, password gates, click limits, and automatic iOS/Android app store routing.",
                    "Buat short link rapi dan mudah diingat lengkap dengan alias kustom, tag kampanye UTM, kunci kata sandi, batas klik, dan routing otomatis ke App Store / Play Store.",
                ]}
            />
            <ShortenerWorkspace />
        </div>
    );
}
