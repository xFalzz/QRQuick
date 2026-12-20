import { PrivacyView } from "@/components/pages/TrustViews";

export const metadata = {
    title: "Privacy Policy (GDPR & UU PDP)",
    description:
        "QRQuick Privacy Policy aligned with GDPR and Indonesia UU PDP No. 27/2022, detailing local-first QR generation and anonymized link telemetry.",
    alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
    return <PrivacyView />;
}
