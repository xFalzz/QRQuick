import { AboutView } from "@/components/pages/TrustViews";

export const metadata = {
    title: "About QRQuick",
    description: "Learn about QRQuick's Optical Print Proof philosophy and our non-expiring static QR code pledge.",
    alternates: { canonical: "/about" },
};

export default function AboutPage() {
    return <AboutView />;
}
