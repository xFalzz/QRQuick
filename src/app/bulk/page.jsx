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
                badge={["QRQuick Batch Production · Static Offline & Dynamic Trackable", "QRQuick Produksi Massal · Statis Offline & Dinamis Terlacak"]}
                title={["Bulk CSV-to-ZIP QR Generator", "Generator QR Massal CSV-ke-ZIP"]}
                description={[
                    "Create up to 100 offline static QR codes locally or batch-generate up to 50 trackable dynamic short links synced to your Cloud Dashboard and exported with manifest.csv.",
                    "Buat hingga 100 QR statis offline di browser atau cetak massal hingga 50 short link dinamis terlacak yang tersinkron ke Dashboard Cloud lengkap dengan manifest.csv.",
                ]}
            />
            <BulkQrWorkspace />
        </div>
    );
}
