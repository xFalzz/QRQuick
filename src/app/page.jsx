import AccordionComponent from "@/components/AccordionComponent";
import HowItWorks from "@/components/HowItWorks";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import QrWorkspace from "@/features/qr-studio/QrWorkspace";

export default function Home() {
    return (
        <>
            <SiteHeader />

            <main id="main-content" className="flex-1">
                <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-12">
                    <div className="max-w-3xl">
                        <h1 className="font-[family-name:var(--font-display)] text-4xl font-extrabold leading-[1.08] tracking-tight text-[var(--ink-primary)] sm:text-5xl md:text-6xl">
                            Create scannable QR codes in seconds.
                        </h1>
                        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
                            Generate permanent static QR codes for URLs, WiFi, vCards, WhatsApp, Events, and Text, or turn on dynamic short links to track scans. Export print-ready 2048px PNG, SVG, or WEBP with zero watermark and no signup.
                        </p>
                    </div>
                </section>

                <QrWorkspace />

                <HowItWorks />

                <AccordionComponent />
            </main>

            <SiteFooter />
        </>
    );
}
