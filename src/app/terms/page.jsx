import { TermsView } from "@/components/pages/TrustViews";

export const metadata = {
    title: "Terms of Service",
    description: "QRQuick Terms of Service and Acceptable Use Policy for QR codes, short links, and AI tools.",
    alternates: { canonical: "/terms" },
};

export default function TermsPage() {
    return <TermsView />;
}
