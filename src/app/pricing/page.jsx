import PageSchema from "@/components/PageSchema";
import PricingView from "@/components/pages/PricingView";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Pricing & Roadmap | Free Forever Tools + Upcoming Pro Plans",
    description:
        "Use QRQuick QR Studio, Smart URL Shortener, Bulk ZIP, QRIS Standee Maker, Cloud Dashboard, and QRQuick AI Studio free today. View planned Pro and Business workspace tiers.",
    path: "/pricing",
    keywords: ["QRQuick Pricing", "Free QR Code Generator No Expiry", "Dynamic QR Pricing"],
});

export default function PricingPage() {
    return (
        <>
            <PageSchema
                name="QRQuick Pricing & Roadmap"
                description="Free Forever active tier covering all live QRQuick tools, Prisma cloud dashboard sync, and QRQuick AI, alongside transparent waitlist info for upcoming Pro and Business tiers."
                path="/pricing"
                breadcrumbs={[{ name: "Pricing", path: "/pricing" }]}
            />
            <PricingView />
        </>
    );
}
