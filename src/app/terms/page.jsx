import PageSchema from "@/components/PageSchema";
import { TermsView } from "@/components/pages/TrustViews";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Terms of Service",
    description:
        "QRQuick Terms of Service and Acceptable Use Policy covering static QR codes, dynamic short links, QRIS merchant standees, and QRQuick AI Studio.",
    path: "/terms",
    keywords: ["QRQuick Terms of Service", "Acceptable Use Policy"],
});

export default function TermsPage() {
    return (
        <>
            <PageSchema
                name="QRQuick Terms of Service"
                description="Terms of service and acceptable use rules for QRQuick QR studio, dynamic short links, and QRQuick AI."
                path="/terms"
                breadcrumbs={[{ name: "Terms of Service", path: "/terms" }]}
            />
            <TermsView />
        </>
    );
}
