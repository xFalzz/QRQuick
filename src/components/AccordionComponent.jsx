"use client";

import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { useLang } from "./LanguageProvider";

const FAQ_ITEMS = [
    {
        id: "static-vs-dynamic",
        qEn: "Do QRQuick QR codes expire?",
        qId: "Apakah QR Code dari QRQuick bisa kedaluwarsa?",
        aEn: "Static QR codes never expire because your data is encoded directly inside the pattern with zero dependency on our servers. Dynamic short-link QR codes stay active indefinitely unless you set an expiration date, click limit, pause them, or delete them using your edit token.",
        aId: "QR Code statis tidak pernah kedaluwarsa karena data dikodekan langsung ke dalam pola QR tanpa ketergantungan server. Short link dinamis aktif terus kecuali Anda mengatur tanggal kedaluwarsa, batas klik, menjeda, atau menghapusnya dengan token edit Anda.",
    },
    {
        id: "print-formats",
        qEn: "Which export format and resolution should I choose for printing?",
        qId: "Format ekspor dan resolusi mana yang terbaik untuk percetakan?",
        aEn: "Choose SVG for posters, banners, packaging, or print shops because vector graphics scale infinitely. For table tents or labels, use our built-in A6 Standee PDF or A4 Sticker Sheet PDF, or export 2048px PNG.",
        aId: "Pilih SVG untuk poster, spanduk, atau kemasan karena vektor tetap tajam di ukuran berapa pun. Untuk meja kasir atau label, gunakan fitur Standee PDF A6, Lembar Stiker A4, atau PNG 2048px.",
    },
    {
        id: "qris-safety",
        qEn: "Is the QRIS Standee Maker safe for merchant payments?",
        qId: "Apakah Pembuat Standee QRIS aman untuk transaksi pembayaran merchant?",
        aEn: "Yes. QRIS images are decoded 100% locally in your browser, validated with EMVCo CRC-16/CCITT-FALSE, re-encoded without changing a single byte of your payment string, and blocked from downloading unless our round-trip decoder verifies an exact match.",
        aId: "Ya. Gambar QRIS dibaca 100% lokal di browser Anda, diverifikasi checksum EMVCo CRC-16/CCITT-FALSE, di-encode ulang tanpa mengubah satu byte pun payload pembayaran, dan tidak bisa diunduh sebelum verifikasi round-trip cocok 100%.",
    },
    {
        id: "ai-security",
        qEn: "How does QRQuick secure QRQuick AI Studio?",
        qId: "Bagaimana QRQuick mengamankan QRQuick AI Studio?",
        aEn: "QRQuick AI is exclusively available to signed-in QRQuick accounts and runs strictly on our server using protected server-side credentials (zero browser API key exposure). Every request is guarded by per-account rate limits (8/min, 40/day), binary image magic-byte checks, prompt-injection fencing, and draft-only outputs that never mutate your database automatically.",
        aId: "QRQuick AI hanya tersedia bagi pengguna yang sudah masuk akun QRQuick dan berjalan ketat di server menggunakan kredensial terproteksi (tanpa membocorkan kunci ke browser). Setiap permintaan dijaga batas per akun (8/menit, 40/hari), verifikasi magic-byte gambar, isolasi prompt-injection, dan mode draf yang tidak mengubah database otomatis.",
    },
    {
        id: "privacy-and-scanning",
        qEn: "What data does QRQuick store when I create or scan a QR code?",
        qId: "Data apa saja yang disimpan QRQuick saat saya membuat atau memindai QR?",
        aEn: "Static QR codes (WiFi, vCard, WhatsApp, SMS, Email, Event, Text) and Bulk ZIP packs are processed 100% locally in your browser. For Dynamic short links, we store only the destination URL, short code, hashed edit token, optional routing/password hash, and anonymized scan counts with no raw IP addresses stored.",
        aId: "QR statis (WiFi, vCard, WhatsApp, SMS, Email, Event, Teks) dan paket Bulk ZIP diproses 100% lokal di browser. Untuk short link dinamis, kami hanya menyimpan URL tujuan, kode pendek, hash token edit, hash sandi opsional, dan metrik anonim tanpa menyimpan alamat IP mentah.",
    },
];

export default function AccordionComponent() {
    const { pick } = useLang();

    return (
        <section id="faq" className="mx-auto mt-12 max-w-4xl px-4 sm:mt-20 sm:px-6">
            <h2 className="font-[family-name:var(--font-display)] text-[1.75rem] leading-[1.1] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                {pick("Frequently asked questions", "Pertanyaan yang sering diajukan")}
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-secondary)] sm:text-base">
                {pick(
                    "Practical answers on print quality, static vs dynamic codes, QRIS safety, and AI security.",
                    "Jawaban praktis mengenai kualitas cetak, kode statis vs dinamis, keamanan QRIS, dan proteksi AI.",
                )}
            </p>

            <div className="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 sm:mt-6 sm:px-6">
                <Accordion type="single" collapsible className="w-full">
                    {FAQ_ITEMS.map((item) => (
                        <AccordionItem key={item.id} value={item.id} className="last:border-b-0">
                            <AccordionTrigger>{pick(item.qEn, item.qId)}</AccordionTrigger>
                            <AccordionContent>{pick(item.aEn, item.aId)}</AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </div>
        </section>
    );
}
