import PageHeader from "@/components/PageHeader";
import PageSchema from "@/components/PageSchema";
import QrWorkspace from "@/features/qr-studio/QrWorkspace";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "QR Studio | Free Print-Ready QR Code Generator",
    description:
        "Design permanent static or trackable dynamic QR codes for 14 payload types (URL, WiFi, WhatsApp, vCard, Event, PDF) with live scannability verification and 2048px PNG, SVG, and print PDF export.",
    path: "/studio",
    keywords: ["QR Code Studio", "Static QR Generator", "Vector SVG QR", "A6 Standee PDF", "A4 QR Sticker Sheet"],
});

export default async function StudioPage({ searchParams }) {
    const params = await searchParams;
    const type = typeof params?.type === "string" ? params.type : "url";
    const mode = params?.mode === "dynamic" ? "dynamic" : "static";
    const tab = ["studio", "tracking", "history"].includes(params?.tab) ? params.tab : "studio";

    return (
        <div className="pb-10 pt-6">
            <PageSchema
                name="QRQuick QR Code Studio"
                description="Free print-ready QR code studio supporting 14 payload types, live contrast and camera scannability verification, and 2048px PNG, SVG, WEBP, and PDF exports."
                path="/studio"
                breadcrumbs={[{ name: "QR Studio", path: "/studio" }]}
            />
            <PageHeader
                containerClass="mx-auto max-w-6xl px-4 sm:px-6"
                badge={["QRQuick Optical Print Proof · 14 QR Types", "QRQuick Optical Print Proof · 14 Tipe QR"]}
                title={["QR Code Studio", "Studio QR Code"]}
                description={[
                    "Build permanent static QR codes or editable dynamic short links, verify optical contrast and scannability in real time, and export PNG, vector SVG, WEBP, or print-ready PDFs.",
                    "Buat QR code statis permanen atau short link dinamis yang bisa diubah, verifikasi kontras optik dan keterbacaan secara langsung, lalu ekspor PNG, SVG vektor, WEBP, atau PDF siap cetak.",
                ]}
            />
            <QrWorkspace key={`${type}-${mode}-${tab}`} initialType={type} initialMode={mode} initialTab={tab} />
        </div>
    );
}
