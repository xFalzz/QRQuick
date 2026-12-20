import PageSchema from "@/components/PageSchema";
import { AboutView } from "@/components/pages/TrustViews";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "About QRQuick",
    description:
        "Learn about QRQuick's Optical Print Proof engineering philosophy, permanent non-expiring static QR pledge, and privacy-first architecture.",
    path: "/about",
    keywords: ["About QRQuick", "Optical Print Proof", "Non-Expiring Static QR Code"],
});

export default function AboutPage() {
    return (
        <>
            <PageSchema
                name="About QRQuick"
                description="QRQuick's Optical Print Proof design philosophy and commitment to permanent, non-expiring static QR codes."
                path="/about"
                breadcrumbs={[{ name: "About", path: "/about" }]}
            />
            <AboutView />
        </>
    );
}
