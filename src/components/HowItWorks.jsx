"use client";

import { CheckCircle2, Printer, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useLang } from "./LanguageProvider";

export default function HowItWorks() {
    const { pick } = useLang();

    return (
        <section id="how-it-works" className="mx-auto mt-12 max-w-6xl px-4 sm:mt-20 sm:px-6">
            <div className="max-w-2xl">
                <h2 className="font-[family-name:var(--font-display)] text-[1.75rem] leading-[1.1] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                    {pick(
                        "Built for clear choices: permanent static or trackable dynamic",
                        "Dirancang transparan: QR statis permanen atau dinamis terlacak",
                    )}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
                    {pick(
                        "QRQuick never wraps your URL in a hidden redirect. Pick permanent offline encoding when longevity matters, or enable dynamic short links when you need click stats and editable destinations.",
                        "QRQuick tidak pernah membungkus URL Anda dengan redirect tersembunyi. Pilih mode statis permanen untuk keandalan seumur hidup, atau aktifkan short link dinamis saat Anda butuh analitik dan tujuan yang bisa diubah.",
                    )}
                </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Static QR Codes", "QR Code Statis")}
                        </h3>
                        <span className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--ink-secondary)]">
                            {pick("Direct payload", "Data langsung")}
                        </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {pick(
                            "Your destination, WiFi credentials, vCard contact, WhatsApp link, or event details are encoded directly into the QR pattern in your browser.",
                            "URL tujuan, kredensial WiFi, kontak vCard, link WhatsApp, atau detail acara dikodekan langsung ke dalam pola QR di browser Anda.",
                        )}
                    </p>
                    <ul className="mt-4 space-y-2.5 text-sm text-[var(--ink-primary)]">
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                            <span>
                                {pick(
                                    "Never expires and keeps working even offline (ideal for WiFi, menus, and vCards).",
                                    "Tidak pernah kedaluwarsa dan tetap bekerja tanpa internet (ideal untuk WiFi, menu, dan vCard).",
                                )}
                            </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                            <span>
                                {pick(
                                    "Zero server storage: WiFi passwords and personal contact fields never leave your device.",
                                    "Nol penyimpanan server: kata sandi WiFi dan kontak pribadi tidak pernah meninggalkan perangkat Anda.",
                                )}
                            </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                            <span>
                                {pick(
                                    "No forced QRQuick watermark or scan ads.",
                                    "Bebas watermark paksa dan bebas iklan saat dipindai.",
                                )}
                            </span>
                        </li>
                    </ul>
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                            {pick("Dynamic Short Links", "Short Link Dinamis")}
                        </h3>
                        <span className="rounded-md bg-[var(--brand-tint)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                            {pick("Opt-in tracking", "Pelacakan opsional")}
                        </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {pick(
                            "Available for web URLs, cloud files, and app links. Encodes a compact QRQuick short URL for cleaner print density, OS routing, and campaign measurement.",
                            "Tersedia untuk URL web, file cloud, dan tautan aplikasi. Menghasilkan short URL ringkas agar kepadatan cetak lebih rapi lengkap dengan routing OS dan analitik.",
                        )}
                    </p>
                    <ul className="mt-4 space-y-2.5 text-sm text-[var(--ink-primary)]">
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <span>
                                {pick(
                                    "Fast server-side redirect with scan counts, unique visitors, device, browser, country breakdown, and CSV export.",
                                    "Redirect cepat di sisi server lengkap dengan jumlah scan, pengunjung unik, perangkat, browser, negara, dan ekspor CSV.",
                                )}
                            </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <span>
                                {pick(
                                    "Custom aliases, UTM builder, password gates, click limits, expiry dates, and iOS/Android routing.",
                                    "Alias kustom, pembuat UTM, kunci sandi, batas klik, tanggal kedaluwarsa, serta routing iOS/Android.",
                                )}
                            </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                            <span>
                                {pick(
                                    "Update destination URLs, pause, or delete links anytime using your browser's private edit token.",
                                    "Ubah URL tujuan, jeda, atau hapus link kapan saja menggunakan token edit privat di browser Anda.",
                                )}
                            </span>
                        </li>
                    </ul>
                </div>
            </div>

            <dl className="mt-6 grid grid-cols-1 divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="flex items-start gap-3 p-5">
                    <Printer className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                    <div>
                        <dt className="text-sm font-semibold text-[var(--ink-primary)]">
                            {pick("Print-ready exports", "Ekspor siap cetak")}
                        </dt>
                        <dd className="mt-1 text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Download sharp 512px to 2048px PNG/WEBP, scalable SVG, A6 standee PDFs, or A4 12-up sticker sheets.",
                                "Unduh PNG/WEBP hingga 2048px, SVG vektor, PDF standee A6, atau lembar stiker A4 isi 12.",
                            )}
                        </dd>
                    </div>
                </div>
                <div className="flex items-start gap-3 p-5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                    <div>
                        <dt className="text-sm font-semibold text-[var(--ink-primary)]">
                            {pick("Scannability verification", "Verifikasi keterbacaan")}
                        </dt>
                        <dd className="mt-1 text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Automatic WCAG contrast checks and live decoder testing confirm your QR scans before going to print.",
                                "Cek kontras WCAG otomatis dan pengujian pemindai langsung memastikan QR dapat discan sebelum dicetak.",
                            )}
                        </dd>
                    </div>
                </div>
                <div className="flex items-start gap-3 p-5">
                    <SlidersHorizontal className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
                    <div>
                        <dt className="text-sm font-semibold text-[var(--ink-primary)]">
                            {pick("Local workspace history", "Riwayat workspace lokal")}
                        </dt>
                        <dd className="mt-1 text-sm text-[var(--ink-secondary)]">
                            {pick(
                                "Your recently created codes and dynamic edit tokens stay saved in your browser with no forced signup.",
                                "Kode terbaru dan token edit dinamis Anda tersimpan aman di browser tanpa kewajiban daftar akun.",
                            )}
                        </dd>
                    </div>
                </div>
            </dl>
        </section>
    );
}
