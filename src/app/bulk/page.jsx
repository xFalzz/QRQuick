import PageHeader from "@/components/PageHeader";
import PageSchema from "@/components/PageSchema";
import BulkQrWorkspace from "@/features/bulk-qr/BulkQrWorkspace";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Bulk CSV-to-ZIP QR Code Generator",
    description:
        "Generate up to 100 static print-ready PNG or vector SVG QR codes from a CSV list and export a structured ZIP archive with manifest.csv completely privately in your browser.",
    path: "/bulk",
    keywords: ["Bulk QR Code Generator", "CSV to QR ZIP", "Batch QR Code Maker", "Event Badge QR Batch"],
});

export default function BulkPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageSchema
                name="QRQuick Bulk CSV-to-ZIP QR Generator"
                description="Client-side batch QR generator converting up to 100 CSV rows into print-ready PNG or vector SVG QR codes packed into a ZIP with manifest.csv."
                path="/bulk"
                breadcrumbs={[{ name: "Bulk CSV-to-ZIP", path: "/bulk" }]}
            />
            <PageHeader
                containerClass="mb-8"
                badge={["QRQuick Batch Production · 100% Client-Side ZIP", "QRQuick Produksi Massal · 100% ZIP di Browser"]}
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
