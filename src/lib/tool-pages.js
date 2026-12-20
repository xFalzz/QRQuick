export const TOOL_PAGES = {
    "wifi-qr": {
        slug: "wifi-qr",
        qrType: "wifi",
        mode: "static",
        title: "Free WiFi QR Code Generator | Printable Guest WiFi Cards",
        description:
            "Create a permanent offline WiFi QR code for your cafe, hotel, office, or home. Encoded 100% in your browser so your WiFi password never leaves your device.",
        badge: "Offline Static · Zero Server Storage",
        badgeId: "Statis Offline · Nol Penyimpanan Server",
        heading: "WiFi QR Code Generator",
        headingId: "Generator QR Code WiFi",
        intro:
            "Let guests connect to your WPA, WPA2, WPA3, or open WiFi network in one camera scan without typing long passwords. Your WiFi password stays strictly inside your browser.",
        introId:
            "Biarkan tamu terhubung ke WiFi WPA, WPA2, WPA3, atau jaringan terbuka cukup dengan sekali scan kamera tanpa mengetik kata sandi panjang. Kata sandi WiFi Anda tetap sepenuhnya di dalam browser.",
        tips: [
            "Print an A6 Standee PDF and place it at reception desks or cafe tables so guests never have to ask for the password.",
            "Keep dark modules on a white background (>= 4.5:1 contrast) so dim restaurant lighting still scans reliably.",
            "If you rotate your guest WiFi password quarterly, generate a fresh static card in seconds with zero account required.",
        ],
        tipsId: [
            "Cetak Standee PDF A6 dan letakkan di meja resepsionis atau meja kafe agar tamu tidak perlu menanyakan kata sandi lagi.",
            "Pertahankan modul gelap di atas latar putih (kontras >= 4.5:1) agar tetap mudah dipindai pada pencahayaan ruangan yang redup.",
            "Jika Anda mengganti kata sandi WiFi tamu secara berkala, buat kartu statis baru dalam hitungan detik tanpa perlu akun.",
        ],
    },
    "whatsapp-qr": {
        slug: "whatsapp-qr",
        qrType: "whatsapp",
        mode: "static",
        title: "Free WhatsApp QR Code Generator | Pre-Filled Chat Link",
        description:
            "Generate a permanent WhatsApp click-to-chat QR code with an optional pre-filled customer message. High-res PNG, SVG, and printable standee PDFs.",
        badge: "Direct wa.me · Instant Customer Chat",
        badgeId: "Langsung wa.me · Chat Pelanggan Instan",
        heading: "WhatsApp QR Code Generator",
        headingId: "Generator QR Code WhatsApp",
        intro:
            "Turn offline foot traffic, product packaging, and business cards into immediate WhatsApp conversations with a pre-filled starter message.",
        introId:
            "Ubah pengunjung toko fisik, kemasan produk, dan kartu nama menjadi percakapan WhatsApp instan lengkap dengan pesan pembuka otomatis.",
        tips: [
            "Include your full international country code (such as +62 for Indonesia or +1 for US/Canada) without spaces or symbols.",
            "Add a short pre-filled greeting like 'Hi, I want to order from the table menu' so your team instantly knows the channel.",
            "Export as A4 12-up stickers to attach directly to shipping boxes or takeaway cups.",
        ],
        tipsId: [
            "Sertakan kode negara lengkap (seperti +62 untuk Indonesia) agar link dapat diakses pelanggan lokal maupun internasional.",
            "Tambahkan pesan pembuka singkat seperti 'Halo, saya ingin memesan dari menu meja' agar tim Anda langsung tahu asal pelanggan.",
            "Ekspor sebagai Lembar Stiker A4 (isi 12) untuk langsung ditempel pada dus pengiriman atau gelas minuman.",
        ],
    },
    "vcard-qr": {
        slug: "vcard-qr",
        qrType: "vcard",
        mode: "static",
        title: "Free vCard Contact QR Code Generator | Digital Business Card",
        description:
            "Encode your name, phone, email, organization, website, and address into a permanent vCard 3.0 QR code that saves directly to iOS and Android Contacts.",
        badge: "vCard 3.0 Standard · Works Offline",
        badgeId: "Standar vCard 3.0 · Berfungsi Offline",
        heading: "vCard Contact QR Generator",
        headingId: "Generator QR Kontak vCard",
        intro:
            "Share your professional contact card at conferences and client meetings with zero subscription fees. Scanning opens the native Save Contact sheet on iPhone and Android.",
        introId:
            "Bagikan kartu kontak profesional Anda di konferensi atau pertemuan klien tanpa biaya langganan. Pemindaian langsung membuka layar Simpan Kontak bawaan iPhone dan Android.",
        tips: [
            "Fill only essential fields (Name, Organization, Phone, Email) to keep the QR matrix clean and effortless to scan on small 2cm business cards.",
            "Download vector SVG so your print designer can scale the code cleanly in Adobe Illustrator or Figma.",
            "Have an existing paper business card? Upload a photo in QRQuick AI Studio to extract your vCard fields automatically.",
        ],
        tipsId: [
            "Isi data inti saja (Nama, Organisasi, Telepon, Email) agar pola QR tidak terlalu padat dan mudah dipindai pada kartu nama ukuran 2 cm.",
            "Unduh vektor SVG agar desainer cetak Anda bisa menyesuaikan ukuran secara tajam di Adobe Illustrator atau Figma.",
            "Sudah punya kartu nama fisik? Unggah fotonya di QRQuick AI Studio untuk mengekstrak data vCard secara otomatis.",
        ],
    },
    "url-shortener": {
        slug: "url-shortener",
        qrType: "url",
        mode: "dynamic",
        kind: "shortener",
        title: "Free Smart URL Shortener with Custom Alias & QR Analytics",
        description:
            "Shorten long marketing URLs with custom aliases, UTM builders, password protection, click caps, expiry dates, and iOS/Android smart routing.",
        badge: "Smart Links · Analytics & OS Routing",
        badgeId: "Smart Link · Analitik & Routing OS",
        heading: "Smart URL Shortener & Dynamic QR",
        headingId: "Pemendek URL Cerdas & QR Dinamis",
        intro:
            "Create clean QRQuick short URLs paired with companion print QR codes, real-time click analytics, and optional iOS/Android routing.",
        introId:
            "Buat short URL QRQuick yang rapi lengkap dengan QR code pendamping, analitik klik real-time, serta opsi routing perangkat iOS/Android.",
        tips: [
            "Use short descriptive aliases like /launch-2026 so printed posters and social bios remain easy to read and trust.",
            "Attach UTM tags to measure offline flyers separately from Instagram bio links in your web analytics.",
            "Sign in to sync links to your cloud dashboard, or keep your browser edit token to update destinations without reprinting.",
        ],
        tipsId: [
            "Gunakan alias singkat yang jelas seperti /promo-2026 agar poster cetak dan bio media sosial mudah dibaca dan dipercaya.",
            "Sertakan parameter UTM untuk membedakan performa brosur cetak dengan klik dari bio Instagram di analitik web Anda.",
            "Masuk akun untuk menyinkronkan link ke dashboard cloud, atau gunakan token edit lokal untuk mengubah tujuan tanpa cetak ulang.",
        ],
    },
    "event-qr": {
        slug: "event-qr",
        qrType: "event",
        mode: "static",
        title: "Free Calendar Event QR Code Generator | iCal / VEVENT",
        description:
            "Create a scannable iCalendar event QR code for invitations, posters, and conference badges so attendees add dates to Apple Calendar or Google Calendar instantly.",
        badge: "iCalendar VEVENT · Works Offline",
        badgeId: "iCalendar VEVENT · Berfungsi Offline",
        heading: "Calendar Event QR Generator",
        headingId: "Generator QR Jadwal Acara Kalender",
        intro:
            "Make workshops, weddings, meetups, and product launches effortless to save. One scan opens the attendee's calendar app with title, time, and venue pre-filled.",
        introId:
            "Permudah peserta menyimpan jadwal lokakarya, pernikahan, meetup, atau peluncuran produk. Sekali pindai langsung membuka aplikasi kalender lengkap dengan judul, jam, dan lokasi.",
        tips: [
            "Always specify both Start and End times so calendar invites block the exact session duration.",
            "Keep the event location concise (venue name + city) so the QR density remains comfortable to scan from a poster wall.",
            "Export at 2048px PNG or vector SVG for print invitations and stage slides.",
        ],
        tipsId: [
            "Selalu cantumkan waktu Mulai dan Selesai agar jadwal di kalender peserta mencakup durasi sesi yang tepat.",
            "Tuliskan lokasi acara secara ringkas (nama tempat + kota) agar kepadatan modul QR tetap nyaman dipindai dari poster.",
            "Ekspor pada resolusi PNG 2048px atau vektor SVG untuk undangan cetak dan slide presentasi.",
        ],
    },
};

export const TOOL_SLUGS = Object.keys(TOOL_PAGES);
