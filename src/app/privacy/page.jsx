import PageSchema from "@/components/PageSchema";
import { PrivacyView } from "@/components/pages/TrustViews";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Privacy Policy (GDPR & UU PDP)",
    description:
        "QRQuick Privacy Policy aligned with GDPR and Indonesia UU PDP No. 27/2022, detailing local-first QR generation, anonymized scan telemetry, and zero-storage QRQuick AI processing.",
    path: "/privacy",
    keywords: ["QRQuick Privacy Policy", "GDPR QR Code Generator", "UU PDP QR Platform"],
});

export default function PrivacyPage() {
    return (
        <>
            <PageSchema
                name="QRQuick Privacy Policy"
                description="QRQuick privacy and data minimization policy aligned with GDPR and Indonesia UU PDP No. 27/2022."
                path="/privacy"
                breadcrumbs={[{ name: "Privacy Policy", path: "/privacy" }]}
            />
            <PrivacyView />
        </>
    );
}
