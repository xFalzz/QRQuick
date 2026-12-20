import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";

const FAQ_ITEMS = [
    {
        id: "static-vs-dynamic",
        question: "Do QRQuick QR codes expire?",
        answer:
            "Static QR codes never expire because your data is encoded directly inside the pattern with zero dependency on our servers. Dynamic short-link QR codes stay active indefinitely unless you set an expiration date, pause them, or delete them using your edit token.",
    },
    {
        id: "print-formats",
        question: "Which export format and resolution should I choose for printing?",
        answer:
            "Choose SVG for posters, banners, packaging, or professional print shops because vector graphics scale cleanly to any size. If your workflow needs a bitmap image (Canva, Google Docs, Word), export PNG at 1024px or 2048px so modules stay sharp.",
    },
    {
        id: "colors-and-logos",
        question: "How do I keep custom colors and logos scannable?",
        answer:
            "Always keep dark modules on a light background with at least a 4.5:1 contrast ratio. When you add a custom logo or icon badge, QRQuick automatically raises error correction to level H (30% recovery) and verifies your rendered QR code with a built-in decoder check.",
    },
    {
        id: "edit-dynamic-qr",
        question: "Can I change the destination URL after printing a dynamic QR code?",
        answer:
            "Yes. When you create a Dynamic QR code, QRQuick generates a private edit token saved in your browser History tab. You can open the Tracking tab, update the destination URL, pause/resume redirection, or delete the link without reprinting the QR.",
    },
    {
        id: "privacy-and-scanning",
        question: "What data does QRQuick store when I create or scan a QR code?",
        answer:
            "Static QR codes (WiFi, vCard, WhatsApp, SMS, Email, Event, Text) are generated 100% locally in your browser and are never sent to our database. For Dynamic QR codes, we store only the destination URL, short code, hashed edit token, and anonymized scan metrics (device, browser, country, and daily hashed visitor count) with no raw IP addresses stored.",
    },
];

export default function AccordionComponent() {
    return (
        <section id="faq" className="mx-auto mt-20 max-w-4xl px-4 sm:px-6">
            <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                Frequently asked questions
            </h2>
            <p className="mt-2 text-base text-[var(--ink-secondary)]">
                Practical answers on print quality, static vs dynamic codes, and privacy.
            </p>

            <div className="mt-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 sm:px-6">
                <Accordion type="single" collapsible className="w-full">
                    {FAQ_ITEMS.map((item) => (
                        <AccordionItem key={item.id} value={item.id} className="last:border-b-0">
                            <AccordionTrigger>{item.question}</AccordionTrigger>
                            <AccordionContent>{item.answer}</AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </div>
        </section>
    );
}
