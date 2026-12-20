import PageHeader from "@/components/PageHeader";
import BulkQrWorkspace from "@/features/bulk-qr/BulkQrWorkspace";

export const metadata = {
    title: "Bulk CSV-to-ZIP QR Code Generator",
    description:
        "Generate up to 100 static print-ready PNG or vector SVG QR codes from a CSV list and export a structured ZIP pack privately in your browser.",
    alternates: { canonical: "/bulk" },
};

export default function BulkPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageHeader
                containerClass="mb-8"
                badge={["Batch Production · 100% Client-Side ZIP", "Produksi Massal · 100% ZIP di Browser"]}
                title={["Bulk CSV-to-ZIP QR Generator", "Generator QR Massal CSV-ke-ZIP"]}
                description={[
                    "Create table menus, event badges, asset inventory labels, or packaging codes in seconds. Every QR code is rendered locally and packed with a manifest CSV.",
                    "Buat kode menu meja, kartu peserta acara, label inventaris aset, atau stiker kemasan dalam hitungan detik. Semua QR dirender lokal dan dikemas bersama manifest CSV.",
                ]}
            />
            <BulkQrWorkspace />
        </div>
    );
}
