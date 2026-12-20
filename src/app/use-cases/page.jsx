import PageSchema from "@/components/PageSchema";
import UseCasesView from "@/components/pages/UseCasesView";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Use Cases | Cafes, Events, Marketing Agencies & UMKM",
    description:
        "Discover practical QRQuick QR code, EMVCo QRIS standee, bulk badge ZIP, smart short-link, and QRQuick AI workflows for hospitality, events, agencies, and merchants.",
    path: "/use-cases",
    keywords: ["QR Code for Cafes", "Restaurant Menu QR PDF", "Event Badge Bulk QR", "UMKM QRIS Standee"],
});

export default function UseCasesPage() {
    return (
        <>
            <PageSchema
                name="QRQuick Use Cases"
                description="Real-world QRQuick workflows for cafes, restaurants, events, marketing agencies, and retail UMKM merchants."
                path="/use-cases"
                breadcrumbs={[{ name: "Use Cases", path: "/use-cases" }]}
            />
            <UseCasesView />
        </>
    );
}
