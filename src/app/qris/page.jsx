import PageHeader from "@/components/PageHeader";
import PageSchema from "@/components/PageSchema";
import QrisWorkspace from "@/features/qris-studio/QrisWorkspace";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "QRIS Print-Card Standee Maker | EMVCo CRC-16 Verified",
    description:
        "Format your official Indonesian merchant QRIS into a sharp A6/A5 cashier standee PDF or PNG with automatic EMVCo CRC-16/CCITT-FALSE checksum and byte-for-byte round-trip verification.",
    path: "/qris",
    keywords: ["QRIS Standee Maker", "Pembuat Standee QRIS", "Cetak QRIS Kasir A6 A5", "EMVCo CRC-16 QRIS Verifier", "Standee QRIS UMKM"],
});

export default function QrisPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageSchema
                name="QRQuick QRIS Cashier Standee Maker"
                description="Local-only EMVCo CRC-16/CCITT-FALSE verified QRIS standee generator creating A6 and A5 print PDFs and high-resolution PNG cards without modifying payment data."
                path="/qris"
                breadcrumbs={[{ name: "QRIS Standee", path: "/qris" }]}
            />
            <PageHeader
                containerClass="mb-8"
                badgeTone="good"
                badge={["QRQuick QRIS Proof · EMVCo CRC-16 Verified", "QRQuick QRIS Proof · Terverifikasi EMVCo CRC-16"]}
                title={["QRIS Cashier Standee Maker", "Pembuat Standee Kasir QRIS"]}
                description={[
                    "Format an official merchant QRIS into a print-ready A6 or A5 standee card. Your exact EMVCo payment string is verified with CRC-16 and round-trip decoded before export is unlocked.",
                    "Ubah QRIS resmi merchant Anda menjadi kartu standee A6 atau A5 siap cetak. String pembayaran EMVCo Anda diverifikasi CRC-16 dan diuji pindai ulang byte-for-byte sebelum ekspor dibuka.",
                ]}
            />
            <QrisWorkspace />
        </div>
    );
}
