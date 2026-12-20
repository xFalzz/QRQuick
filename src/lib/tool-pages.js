export const TOOL_PAGES = {
    "wifi-qr": {
        slug: "wifi-qr",
        qrType: "wifi",
        mode: "static",
        title: "Free WiFi QR Code Generator | Printable Guest WiFi Cards",
        description:
            "Create a permanent offline WiFi QR code for your cafe, hotel, office, or home. Encoded 100% in your browser so your WiFi password never leaves your device.",
        badge: "Offline Static · Zero Server Storage",
        heading: "WiFi QR Code Generator",
        intro:
            "Let guests connect to your WPA, WPA2, WPA3, or open WiFi network in one camera scan without typing long passwords. Your WiFi password stays strictly inside your browser.",
        tips: [
            "Print an A6 Standee PDF and place it at reception desks or cafe tables so guests never have to ask for the password.",
            "Keep dark modules on a white background (>= 4.5:1 contrast) so dim restaurant lighting still scans reliably.",
            "If you rotate your guest WiFi password quarterly, generate a fresh static card in seconds with zero account required.",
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
        heading: "WhatsApp QR Code Generator",
        intro:
            "Turn offline foot traffic, product packaging, and business cards into immediate WhatsApp conversations with a pre-filled starter message.",
        tips: [
            "Include your full international country code (such as +62 for Indonesia or +1 for US/Canada) without spaces or symbols.",
            "Add a short pre-filled greeting like 'Hi, I want to order from the table menu' so your team instantly knows the channel.",
            "Export as A4 12-up stickers to attach directly to shipping boxes or takeaway cups.",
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
        heading: "vCard Contact QR Generator",
        intro:
            "Share your professional contact card at conferences and client meetings with zero subscription fees. Scanning opens the native Save Contact sheet on iPhone and Android.",
        tips: [
            "Fill only essential fields (Name, Organization, Phone, Email) to keep the QR matrix clean and effortless to scan on small 2cm business cards.",
            "Download vector SVG so your print designer can scale the code cleanly in Adobe Illustrator or Figma.",
            "Have an existing paper business card? Upload a photo in QRQuick AI Studio to extract your vCard fields automatically.",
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
        heading: "Smart URL Shortener & Dynamic QR",
        intro:
            "Create clean QRQuick short URLs paired with companion print QR codes, real-time click analytics, and optional iOS/Android routing.",
        tips: [
            "Use short descriptive aliases like /launch-2026 so printed posters and social bios remain easy to read and trust.",
            "Attach UTM tags to measure offline flyers separately from Instagram bio links in your web analytics.",
            "Your private edit token is saved automatically in browser history so you can change destinations later without reprinting.",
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
        heading: "Calendar Event QR Generator",
        intro:
            "Make workshops, weddings, meetups, and product launches effortless to save. One scan opens the attendee's calendar app with title, time, and venue pre-filled.",
        tips: [
            "Always specify both Start and End times so calendar invites block the exact session duration.",
            "Keep the event location concise (venue name + city) so the QR density remains comfortable to scan from a poster wall.",
            "Export at 2048px PNG or vector SVG for print invitations and stage slides.",
        ],
    },
};

export const TOOL_SLUGS = Object.keys(TOOL_PAGES);
