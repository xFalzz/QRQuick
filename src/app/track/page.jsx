import TrackPageClient from "@/features/qr-tracking/TrackPageClient";

export const metadata = {
    title: "Track QR Analytics & Live Scanner",
    description:
        "Inspect dynamic QR and short-link scan statistics, export CSV analytics, update destinations with your edit token, or scan QR images and camera feeds privately.",
    alternates: { canonical: "/track" },
};

export default async function TrackPage({ searchParams }) {
    const params = await searchParams;
    const code = typeof params?.code === "string" ? params.code : "";
    return <TrackPageClient key={code || "default"} initialCode={code} />;
}
