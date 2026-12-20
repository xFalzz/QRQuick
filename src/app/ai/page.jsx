import PageHeader from "@/components/PageHeader";
import AiStudioWorkspace from "@/features/ai-studio/AiStudioWorkspace";

export const metadata = {
    title: "Gemini AI Studio | Photo-to-QR, Brand-DNA Styler & UTM Campaign Planner",
    description:
        "Extract vCard, WiFi, and Event QR codes from photos, generate contrast-verified brand palettes, and plan multi-channel UTM campaigns safely with server-guarded Gemini AI.",
    alternates: { canonical: "/ai" },
};

export default function AiStudioPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageHeader
                containerClass="mb-8"
                badge={["Powered by Gemini AI · Strict Server Guardrails", "Didukung Gemini AI · Pengamanan Server Ketat"]}
                title={["QRQuick AI Studio", "QRQuick AI Studio"]}
                description={[
                    "Turn photos into ready-to-print QR data, generate contrast-verified brand palettes, and draft multi-channel UTM short-link plans with strict server-side quotas and zero BYOK risk.",
                    "Ubah foto menjadi data QR siap cetak, buat palet warna brand terverifikasi kontrasnya, dan susun rencana kampanye UTM multi-kanal dengan kuota server ketat tanpa risiko BYOK.",
                ]}
            />
            <AiStudioWorkspace />
        </div>
    );
}
