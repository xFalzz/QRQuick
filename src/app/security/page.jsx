import PageSchema from "@/components/PageSchema";
import { SecurityView } from "@/components/pages/TrustViews";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Security Architecture",
    description:
        "How QRQuick secures dynamic short links, password gates, QRIS EMVCo CRC-16 checks, SSRF/XSS defenses, and account-protected server-isolated QRQuick AI endpoints.",
    path: "/security",
    keywords: ["QRQuick Security", "Safe QR Code Platform", "SSRF Protected URL Shortener", "QRIS CRC-16 Safety"],
});

export default function SecurityPage() {
    return (
        <>
            <PageSchema
                name="QRQuick Security Architecture"
                description="Defense-in-depth engineering across QRQuick dynamic redirects, scrypt password gates, EMVCo CRC-16 QRIS checks, and account-authenticated QRQuick AI endpoints."
                path="/security"
                breadcrumbs={[{ name: "Security", path: "/security" }]}
            />
            <SecurityView />
        </>
    );
}
