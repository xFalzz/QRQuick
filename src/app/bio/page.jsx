import PageHeader from "@/components/PageHeader";
import PageSchema from "@/components/PageSchema";
import BioBuilderWorkspace from "@/features/bio-builder/BioBuilderWorkspace";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Link-in-Bio & Digital QR Menu Builder",
    description:
        "Build lightweight mobile Link-in-Bio hubs or cafe digital QR menus hosted at /u/your-handle with an automatic high-contrast print-ready QR code.",
    path: "/bio",
    keywords: ["Digital Menu QR Maker", "Link in Bio QR Code", "Cafe Table QR Menu", "Micro Landing Page QR"],
});

export default function BioBuilderPage() {
    return (
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
            <PageSchema
                name="QRQuick Link-in-Bio & Digital Menu Builder"
                description="Create mobile-first Link-in-Bio hubs and cafe digital menus with instant print-ready QR code generation."
                path="/bio"
                breadcrumbs={[{ name: "Bio & Digital Menu", path: "/bio" }]}
            />
            <PageHeader
                containerClass="mb-8"
                badge={["QRQuick Micro-Pages · Bio & Digital Menu", "Halaman Mikro QRQuick · Bio & Menu Digital"]}
                title={["Link-in-Bio & Digital Menu Builder", "Pembuat Link-in-Bio & Menu Digital"]}
                description={[
                    "Launch a fast mobile page for your cafe menu, UMKM catalog, or creator links at /u/your-name, paired automatically with a crisp downloadable QR code.",
                    "Terbitkan halaman seluler super cepat untuk menu kafe, katalog UMKM, atau tautan kreator di /u/nama-anda, lengkap dengan QR Code siap cetak otomatis.",
                ]}
            />
            <BioBuilderWorkspace />
        </div>
    );
}
