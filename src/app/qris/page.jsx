import PageHeader from "@/components/PageHeader";
import QrisWorkspace from "@/features/qris-studio/QrisWorkspace";

export const metadata = {
    title: "QRIS Print-Card Standee Maker | CRC-16 Verified",
    description:
        "Turn your official merchant QRIS into a sharp A6/A5 cashier standee PDF or PNG with automatic EMVCo CRC-16/CCITT-FALSE checksum and byte-for-byte round-trip verification.",
    alternates: { canonical: "/qris" },
};

export default function QrisPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageHeader
                containerClass="mb-8"
                badgeTone="good"
                badge={["EMVCo CRC-16 Verified · 100% Client-Side Privacy", "Terverifikasi EMVCo CRC-16 · 100% Privat di Browser"]}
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
