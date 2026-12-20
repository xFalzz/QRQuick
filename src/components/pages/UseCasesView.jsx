"use client";

import Link from "next/link";
import { ArrowRight, Coffee, Megaphone, Store, Ticket } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export default function UseCasesView() {
    const { pick } = useLang();

    const cases = [
        {
            icon: Coffee,
            title: pick("Cafes, Restaurants & Hospitality", "Kafe, Restoran & Perhotelan"),
            desc: pick(
                "Print crisp A6 table-tent PDFs for digital menus, offline guest WiFi cards, and CRC-16 verified QRIS counter standees. Update seasonal menu links anytime without reprinting acrylic stands.",
                "Cetak PDF table-tent A6 yang tajam untuk menu digital, kartu WiFi tamu offline, dan standee kasir QRIS terverifikasi CRC-16. Ubah link menu musiman kapan saja tanpa cetak ulang.",
            ),
            links: [
                { href: "/tools/wifi-qr", label: pick("WiFi QR", "QR WiFi") },
                { href: "/qris", label: pick("QRIS Standee", "Standee QRIS") },
                { href: "/studio", label: pick("Menu PDF Standee", "Standee PDF Menu") },
            ],
        },
        {
            icon: Ticket,
            title: pick("Events, Conferences & Campus Activities", "Acara, Konferensi & Kegiatan Kampus"),
            desc: pick(
                "Batch-generate 100 attendee badges or session links in one ZIP pack, share iCalendar VEVENT codes on stage slides, and protect VIP material links with password gates and click limits.",
                "Buat 100 kode kartu peserta sekaligus dalam satu file ZIP, bagikan QR jadwal kalender di slide presentasi, dan kunci link materi VIP dengan kata sandi serta batas klik.",
            ),
            links: [
                { href: "/bulk", label: pick("Bulk CSV-to-ZIP", "Massal CSV ke ZIP") },
                { href: "/tools/event-qr", label: pick("Event QR", "QR Acara") },
                { href: "/shorten", label: pick("Password Gate", "Kunci Kata Sandi") },
            ],
        },
        {
            icon: Megaphone,
            title: pick("Marketing Agencies & Growth Teams", "Agensi Pemasaran & Tim Growth"),
            desc: pick(
                "Draft multi-channel UTM campaigns with QRQuick AI, route mobile traffic automatically to the Apple App Store or Google Play, and export 14-day scan CSV reports for client decks.",
                "Susun kampanye UTM lintas kanal dengan QRQuick AI, arahkan trafik ponsel otomatis ke App Store atau Google Play, dan ekspor laporan CSV 14 hari untuk presentasi klien.",
            ),
            links: [
                { href: "/ai", label: pick("QRQuick AI Planner", "Perencana QRQuick AI") },
                { href: "/shorten", label: pick("OS Smart Routing", "Routing Pintar OS") },
                { href: "/track", label: pick("CSV Analytics", "Analitik CSV") },
            ],
        },
        {
            icon: Store,
            title: pick("UMKM, Retail Packaging & Creators", "UMKM, Kemasan Produk & Kreator"),
            desc: pick(
                "Print A4 12-up sticker sheets linking packaging straight to WhatsApp order chats, product warranty guides, or digital business cards (vCard 3.0) with zero recurring fees.",
                "Cetak lembar stiker A4 isi 12 untuk kemasan yang langsung terhubung ke chat WhatsApp pemesanan, panduan produk, atau kartu nama digital vCard 3.0 tanpa biaya langganan.",
            ),
            links: [
                { href: "/tools/whatsapp-qr", label: pick("WhatsApp QR", "QR WhatsApp") },
                { href: "/tools/vcard-qr", label: pick("vCard QR", "QR Kartu Nama") },
                { href: "/studio", label: pick("A4 Sticker Sheet", "Lembar Stiker A4") },
            ],
        },
    ];

    return (
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
            <div className="max-w-2xl">
                <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                    {pick("Real-World Workflows", "Skenario Penggunaan Nyata")}
                </span>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                    {pick("Built for physical print and digital growth", "Dirancang untuk cetakan fisik dan pertumbuhan digital")}
                </h1>
                <p className="mt-2 text-base text-[var(--ink-secondary)]">
                    {pick(
                        "See how cafes, event organizers, marketing teams, and independent merchants run reliable QR and short-link workflows with QRQuick.",
                        "Lihat bagaimana kafe, penyelenggara acara, tim pemasaran, dan pelaku UMKM menjalankan alur kerja QR dan short link secara andal bersama QRQuick.",
                    )}
                </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
                {cases.map((item) => {
                    const Icon = item.icon;
                    return (
                        <article
                            key={item.title}
                            className="card-hover flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
                        >
                            <div>
                                <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--brand-tint)] text-[var(--brand-accent)]">
                                    <Icon className="h-5 w-5" aria-hidden="true" />
                                </span>
                                <h2 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                                    {item.title}
                                </h2>
                                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">{item.desc}</p>
                            </div>
                            <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-4">
                                {item.links.map((lnk) => (
                                    <Link
                                        key={lnk.href + lnk.label}
                                        href={lnk.href}
                                        className="inline-flex min-h-11 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--brand-solid)] hover:text-[var(--brand-accent)]"
                                    >
                                        <span>{lnk.label}</span>
                                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                    </Link>
                                ))}
                            </div>
                        </article>
                    );
                })}
            </div>
        </div>
    );
}
