import PricingView from "@/components/pages/PricingView";

export const metadata = {
    title: "Pricing & Roadmap | Free Forever Tools + Upcoming Pro Plans",
    description:
        "Use QRQuick QR Studio, Smart URL Shortener, Bulk ZIP, QRIS Standee Maker, and Gemini AI Studio free today. View planned Pro and Business cloud workspace tiers.",
    alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
    return <PricingView />;
}
