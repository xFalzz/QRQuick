import PageHeader from "@/components/PageHeader";
import ShortenerWorkspace from "@/features/url-shortener/ShortenerWorkspace";

export const metadata = {
    title: "Smart URL Shortener | Custom Alias, Device Routing & Password Gate",
    description:
        "Shorten long URLs with custom aliases, UTM builders, expiration dates, click caps, password protection, and iOS/Android smart device routing.",
    alternates: { canonical: "/shorten" },
};

export default function ShortenPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageHeader
                containerClass="mb-8"
                badge={["Smart Link Shortener · iOS / Android Routing", "Pemendek Link Cerdas · Routing iOS / Android"]}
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
