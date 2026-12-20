import { headers } from "next/headers";
import PageHeader from "@/components/PageHeader";
import PageSchema from "@/components/PageSchema";
import AiStudioWorkspace from "@/features/ai-studio/AiStudioWorkspace";
import { getServerSession } from "@/lib/auth";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
    title: "QRQuick AI Studio | Photo-to-QR Vision, Brand-DNA & UTM Planner",
    description:
        "Extract vCard, WiFi, and Event QR codes from photos, generate WCAG contrast-verified Brand-DNA QR palettes, and plan multi-channel UTM campaigns with QRQuick AI for registered accounts.",
    path: "/ai",
    keywords: [
        "QRQuick AI Studio",
        "Photo to QR Code",
        "AI QR Code Designer",
        "Brand DNA QR Styler",
        "UTM Campaign Planner",
        "Business Card to vCard QR",
    ],
});

export default async function AiStudioPage() {
    const session = await getServerSession(await headers());
    const initialUser = session?.user?.id
        ? {
              id: session.user.id,
              name: session.user.name || "Member",
              email: session.user.email || "",
          }
        : null;

    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageSchema
                name="QRQuick AI Studio"
                description="Account-protected QRQuick AI suite for Photo-to-QR extraction, contrast-verified Brand-DNA QR styling, and multi-channel UTM campaign planning."
                path="/ai"
                breadcrumbs={[{ name: "QRQuick AI Studio", path: "/ai" }]}
            />
            <PageHeader
                containerClass="mb-8"
                badge={["QRQuick AI · Account-Protected Intelligence", "QRQuick AI · Kecerdasan Terproteksi Akun"]}
                title={["QRQuick AI Studio", "QRQuick AI Studio"]}
                description={[
                    "Turn photos into ready-to-print QR data, generate contrast-verified Brand-DNA palettes, and draft multi-channel UTM short-link plans using QRQuick AI with zero API key setup.",
                    "Ubah foto menjadi data QR siap cetak, buat palet warna Brand-DNA terverifikasi kontrasnya, dan susun rencana kampanye UTM multi-kanal bersama QRQuick AI tanpa perlu mengatur API key.",
                ]}
            />
            <AiStudioWorkspace initialUser={initialUser} />
        </div>
    );
}
