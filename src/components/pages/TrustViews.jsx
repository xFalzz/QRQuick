"use client";

import Link from "next/link";
import { ShieldCheck, Lock, EyeOff, FileCheck2 } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

function LegalShell({ badge, title, subtitle, children }) {
    return (
        <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6">
            <span className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-accent)]">
                {badge}
            </span>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                {title}
            </h1>
            <p className="mt-2 text-base leading-relaxed text-[var(--ink-secondary)]">{subtitle}</p>
            <div className="mt-8 space-y-6">{children}</div>
        </div>
    );
}

function Card({ title, children }) {
    return (
        <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                {title}
            </h2>
            <div className="mt-2.5 space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">{children}</div>
        </section>
    );
}

export function AboutView() {
    const { pick } = useLang();
    return (
        <LegalShell
            badge={pick("About QRQuick", "Tentang QRQuick")}
            title={pick("Honest QR & link tools engineered for print permanence.", "Alat QR & short link jujur yang dirancang untuk cetakan permanen.")}
            subtitle={pick(
                "Too many QR websites bait users into printing a 'free' code that breaks behind a subscription wall two weeks later. QRQuick was built to end that trap.",
                "Terlalu banyak situs QR menjebak pengguna mencetak kode 'gratis' yang mati di balik paywall dua minggu kemudian. QRQuick dibangun untuk mengakhiri jebakan tersebut.",
            )}
        >
            <Card title={pick("The Optical Print Proof Philosophy", "Filosofi Optical Print Proof")}>
                <p>
                    {pick(
                        "QR codes live in the physical world: on cafe tables, packaging boxes, event badges, and cashier counters. Every screen in QRQuick is designed like a Swiss print-inspection proof, verifying WCAG contrast and real camera decodability before ink hits paper.",
                        "QR code hidup di dunia nyata: di meja kafe, kemasan produk, tanda peserta acara, dan meja kasir. Setiap tampilan QRQuick dirancang seperti lembar pratinjau cetak presisi yang memverifikasi kontras WCAG dan keterbacaan kamera sebelum dicetak.",
                    )}
                </p>
            </Card>
            <Card title={pick("Our Non-Expiring Pledge", "Komitmen Tanpa Jebakan Kedaluwarsa")}>
                <p>
                    {pick(
                        "Static QR codes generated on QRQuick encode your destination directly in your browser with zero middleman server. Dynamic short links are strictly opt-in, clearly labeled, and controlled by your own private edit token.",
                        "QR statis dari QRQuick mengodekan data langsung di browser Anda tanpa server perantara. Short link dinamis bersifat opsional (opt-in), berlabel jelas, dan dapat Anda kelola sendiri melalui token edit privat.",
                    )}
                </p>
                <div className="pt-2">
                    <Link href="/studio" className="font-semibold text-[var(--brand-accent)] hover:underline">
                        {pick("Open QR Studio ->", "Buka QR Studio ->")}
                    </Link>
                </div>
            </Card>
        </LegalShell>
    );
}

export function SecurityView() {
    const { pick } = useLang();
    const pillars = [
        {
            icon: ShieldCheck,
            title: pick("SSRF, XSS & Redirect Loop Defense", "Proteksi SSRF, XSS & Loop Redirect"),
            desc: pick(
                "All destination URLs (including iOS/Android overrides) are restricted strictly to public http/https hosts. Private IPv4/IPv6 ranges, localhost, cloud metadata endpoints, javascript:, and data: schemes are blocked at both creation and redirect time.",
                "Seluruh URL tujuan (termasuk override iOS/Android) dibatasi ketat hanya untuk host http/https publik. Rentang IP privat, localhost, metadata cloud, serta skema javascript:/data: diblokir saat pembuatan dan pengalihan.",
            ),
        },
        {
            icon: Lock,
            title: pick("Cryptographic Access Controls", "Kontrol Akses Kriptografis"),
            desc: pick(
                "Creator edit tokens are 192-bit random values hashed with SHA-256 and verified using constant-time comparisons. Optional link passwords are salted and derived via scrypt, and password unlock attempts are rate-limited per IP.",
                "Token edit pembuat menggunakan nilai acak 192-bit yang di-hash SHA-256 dan diverifikasi secara constant-time. Kata sandi link opsional di-salt dan di-hash dengan scrypt, dengan pembatasan percobaan per IP.",
            ),
        },
        {
            icon: EyeOff,
            title: pick("Server-Isolated QRQuick AI Guardrails", "Pengamanan QRQuick AI Terisolasi di Server"),
            desc: pick(
                "QRQuick AI requires an authenticated QRQuick account and runs exclusively on our server using protected server-managed credentials (zero browser exposure, zero BYOK risk). Requests are constrained by per-account burst and daily quotas, binary image magic-byte checks, prompt-injection fencing, Zod output validation, server-side contrast enforcement, and draft-only suggestions.",
                "QRQuick AI mewajibkan akun QRQuick yang terautentikasi dan berjalan eksklusif di server menggunakan kredensial terkelola server (tanpa paparan browser dan tanpa risiko BYOK). Permintaan dijaga oleh kuota per menit/harian per akun, validasi magic-byte gambar, isolasi prompt-injection, validasi Zod, pemeriksaan kontras server, dan mode draf.",
            ),
        },
        {
            icon: FileCheck2,
            title: pick("Payment-Safe QRIS Verification", "Verifikasi QRIS Aman Pembayaran"),
            desc: pick(
                "QRIS decoding and standee rendering happen 100% inside your browser. QRQuick validates EMVCo CRC-16/CCITT-FALSE checksums and blocks export unless a round-trip decoder confirms byte-for-byte identity with your original QRIS string.",
                "Pembacaan QRIS dan pembuatan standee berjalan 100% di dalam browser Anda. QRQuick memvalidasi checksum EMVCo CRC-16/CCITT-FALSE dan memblokir ekspor jika hasil pemindaian ulang tidak cocok 100% byte-for-byte.",
            ),
        },
    ];

    return (
        <LegalShell
            badge={pick("Security Architecture", "Arsitektur Keamanan")}
            title={pick("Defense-in-depth for every scan, link, and AI call.", "Keamanan berlapis untuk setiap scan, link, dan panggilan AI.")}
            subtitle={pick(
                "How QRQuick protects link creators, end scanners, merchants, and infrastructure against abuse.",
                "Bagaimana QRQuick melindungi pembuat link, pemindai akhir, merchant, dan infrastruktur dari penyalahgunaan.",
            )}
        >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {pillars.map((p) => {
                    const Icon = p.icon;
                    return (
                        <div
                            key={p.title}
                            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                        >
                            <Icon className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />
                            <h2 className="mt-3 font-[family-name:var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
                                {p.title}
                            </h2>
                            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">{p.desc}</p>
                        </div>
                    );
                })}
            </div>
            <Card title={pick("Found a vulnerability or suspicious link?", "Menemukan kerentanan atau link mencurigakan?")}>
                <p>
                    {pick(
                        "Report phishing, malware, or impersonation links immediately via our Abuse Report form, or email qrquicks@gmail.com for responsible security disclosure.",
                        "Laporkan link phishing, malware, atau penipuan segera melalui formulir Lapor Penyalahgunaan, atau kirim email ke qrquicks@gmail.com untuk pengungkapan keamanan bertanggung jawab.",
                    )}
                </p>
                <Link href="/report" className="inline-block font-semibold text-[var(--brand-accent)] hover:underline">
                    {pick("Open Abuse Report Form ->", "Buka Formulir Lapor Penyalahgunaan ->")}
                </Link>
            </Card>
        </LegalShell>
    );
}

export function PrivacyView() {
    const { pick } = useLang();
    return (
        <LegalShell
            badge={pick("Privacy Policy · GDPR & UU PDP No. 27/2022", "Kebijakan Privasi · GDPR & UU PDP No. 27/2022")}
            title={pick("Privacy Policy", "Kebijakan Privasi")}
            subtitle={pick(
                "Last updated: December 20, 2026. Designed with data minimization across Indonesia (UU PDP No. 27/2022) and the European Union (GDPR).",
                "Terakhir diperbarui: 20 Desember 2026. Dirancang dengan prinsip minimisasi data selaras UU PDP No. 27/2022 Indonesia dan GDPR Uni Eropa.",
            )}
        >
            <Card title={pick("1. Local-Only Features (Zero Server Collection)", "1. Fitur Lokal (Nol Pengumpulan Server)")}>
                <p>
                    {pick(
                        "Static QR generation (WiFi passwords, vCard personal contacts, WhatsApp numbers, plain text, calendar events), Bulk CSV-to-ZIP packs, QRIS standee generation, and camera/image QR decoding run 100% locally in your browser. Those payloads are never sent to QRQuick servers.",
                        "Pembuatan QR statis (kata sandi WiFi, kontak vCard, nomor WhatsApp, teks, jadwal acara), paket Bulk CSV-to-ZIP, standee QRIS, serta pemindaian kamera/gambar berjalan 100% lokal di browser Anda dan tidak pernah dikirim ke server QRQuick.",
                    )}
                </p>
            </Card>
            <Card title={pick("2. Dynamic Short Links & Anonymized Analytics", "2. Short Link Dinamis & Analitik Anonim")}>
                <p>
                    {pick(
                        "When you opt in to create a dynamic short link, we store the destination URL, optional iOS/Android routing URLs, short code, hashed edit token, hashed link password (if set), and aggregated scan telemetry (timestamp, coarse country/city header, device type, OS, browser, and a daily rotating salted hash to estimate unique visitors). We do not store raw IP addresses or third-party tracking cookies.",
                        "Saat Anda memilih membuat short link dinamis, kami hanya menyimpan URL tujuan, URL routing iOS/Android opsional, kode pendek, hash token edit, hash kata sandi opsional, dan telemetri scan teragregasi (waktu, negara/kota kasar, tipe perangkat, OS, browser, serta hash bergaram harian untuk menghitung pengunjung unik). Kami tidak menyimpan alamat IP mentah maupun cookie pelacak pihak ketiga.",
                    )}
                </p>
            </Card>
            <Card title={pick("3. QRQuick AI Data Handling", "3. Penanganan Data di QRQuick AI")}>
                <p>
                    {pick(
                        "When you sign in and explicitly submit a photo or prompt in QRQuick AI Studio, the input is sent securely over HTTPS to our server and processed on our isolated inference pipeline with conversation storage disabled (store: false). Avoid uploading sensitive identity documents or confidential credentials.",
                        "Saat Anda masuk akun dan secara sadar mengirim foto atau teks di QRQuick AI Studio, masukan dikirim terenkripsi melalui HTTPS ke server kami dan diproses pada jalur inferensi terisolasi dengan penyimpanan percakapan dinonaktifkan (store: false). Hindari mengunggah dokumen identitas sensitif atau kredensial rahasia.",
                    )}
                </p>
            </Card>
            <Card title={pick("4. Your Rights & Deletion", "4. Hak Anda & Penghapusan Data")}>
                <p>
                    {pick(
                        "You can permanently delete any dynamic short link and its associated scan records immediately from the Track page using your browser's edit token, or contact qrquicks@gmail.com for privacy requests.",
                        "Anda dapat menghapus permanen short link dinamis beserta seluruh catatan scan-nya secara langsung melalui halaman Lacak menggunakan token edit di browser Anda, atau hubungi qrquicks@gmail.com untuk permintaan privasi.",
                    )}
                </p>
            </Card>
        </LegalShell>
    );
}

export function TermsView() {
    const { pick } = useLang();
    return (
        <LegalShell
            badge={pick("Terms of Service & Acceptable Use", "Ketentuan Layanan & Penggunaan Wajar")}
            title={pick("Terms of Service", "Ketentuan Layanan")}
            subtitle={pick(
                "Last updated: December 20, 2026. Clear rules for safe and reliable use of QRQuick.",
                "Terakhir diperbarui: 20 Desember 2026. Aturan jelas demi penggunaan QRQuick yang aman dan andal.",
            )}
        >
            <Card title={pick("1. Acceptable Use Policy", "1. Kebijakan Penggunaan yang Diperbolehkan")}>
                <p>
                    {pick(
                        "You may not use QRQuick dynamic short links or AI tools to distribute phishing pages, malware, credential harvesting forms, spam, illegal content, or impersonate financial institutions. Reported abusive links may be disabled without notice.",
                        "Anda dilarang menggunakan short link dinamis atau fitur AI QRQuick untuk menyebarkan phishing, malware, pencurian kredensial, spam, konten ilegal, atau peniruan lembaga keuangan. Link yang terbukti melanggar dapat dinonaktifkan tanpa pemberitahuan.",
                    )}
                </p>
            </Card>
            <Card title={pick("2. Merchant Responsibility on Print & QRIS", "2. Tanggung Jawab Cetak & QRIS Merchant")}>
                <p>
                    {pick(
                        "Always perform a physical test scan on printed materials and confirm your merchant name before placing a QRIS standee at a cashier counter. QRQuick provides verification checks as an engineering safeguard, while final print and merchant verification remains your responsibility.",
                        "Selalu lakukan uji pindai fisik pada hasil cetakan dan pastikan nama merchant sudah benar sebelum menaruh standee QRIS di meja kasir. QRQuick menyediakan verifikasi teknis sebagai pengaman tambahan, sedangkan verifikasi akhir tetap menjadi tanggung jawab pengguna.",
                    )}
                </p>
            </Card>
            <Card title={pick("3. Service Availability & Quotas", "3. Ketersediaan Layanan & Kuota")}>
                <p>
                    {pick(
                        "Free dynamic link creation and AI Studio endpoints are subject to fair-use rate limits to ensure reliability for all users. Static QR codes generated locally continue operating independently of QRQuick servers.",
                        "Pembuatan link dinamis gratis dan endpoint AI Studio tunduk pada batas penggunaan wajar demi keandalan bersama. QR statis yang dibuat secara lokal tetap berfungsi terlepas dari ketersediaan server QRQuick.",
                    )}
                </p>
            </Card>
        </LegalShell>
    );
}
