import PageHeader from "@/components/PageHeader";
import QrWorkspace from "@/features/qr-studio/QrWorkspace";

export const metadata = {
    title: "QR Studio | Free Print-Ready QR Code Generator",
    description:
        "Design static or trackable dynamic QR codes for URLs, WiFi, WhatsApp, vCards, Events, and files with live scannability verification and 2048px PNG, SVG, and PDF print export.",
    alternates: { canonical: "/studio" },
};

export default async function StudioPage({ searchParams }) {
    const params = await searchParams;
    const type = typeof params?.type === "string" ? params.type : "url";
    const mode = params?.mode === "dynamic" ? "dynamic" : "static";
    const tab = ["studio", "tracking", "history"].includes(params?.tab) ? params.tab : "studio";

    return (
        <div className="pb-10 pt-6">
            <PageHeader
                containerClass="mx-auto max-w-6xl px-4 sm:px-6"
                badge={["Optical Print Proof · 14 QR Types", "Optical Print Proof · 14 Tipe QR"]}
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
