import PageSchema from "@/components/PageSchema";
import TrackPageClient from "@/features/qr-tracking/TrackPageClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Track QR Analytics & Live Browser Scanner",
    description:
        "Inspect 14-day dynamic QR and short-link scan statistics, export CSV analytics, update destinations and routing with your edit token or account, or scan QR codes privately via camera.",
    path: "/track",
    keywords: ["QR Code Analytics", "Track QR Scans", "Online QR Scanner", "Dynamic QR Editor", "Short Link Click Counter"],
});

export default async function TrackPage({ searchParams }) {
    const params = await searchParams;
    const code = typeof params?.code === "string" ? params.code : "";
    return (
        <>
            <PageSchema
                name="QRQuick Live Analytics & QR Scanner"
                description="Inspect 14-day scan graphs, device and country breakdowns, export CSV reports, manage dynamic links, or decode QR codes privately in the browser."
                path="/track"
                breadcrumbs={[{ name: "Track & Scan", path: "/track" }]}
            />
            <TrackPageClient key={code || "default"} initialCode={code} />
        </>
    );
}
