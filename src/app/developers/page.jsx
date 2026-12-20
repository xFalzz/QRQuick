import PageSchema from "@/components/PageSchema";
import DevelopersView from "@/components/pages/DevelopersView";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Developers & REST API Documentation",
    description:
        "Integrate QRQuick dynamic short links, 30-day scan analytics, smart device routing, health checks, and AI agent discovery (/llms.txt) via clean REST JSON endpoints.",
    path: "/developers",
    keywords: ["QRQuick REST API", "URL Shortener API", "QR Code Analytics API", "llms.txt AI Agent API"],
});

export default function DevelopersPage() {
    return (
        <>
            <PageSchema
                name="QRQuick Developers & REST API"
                description="Public REST JSON API v1 documentation, curl examples, live health tester, and AI agent discovery via /llms.txt."
                path="/developers"
                breadcrumbs={[{ name: "Developers", path: "/developers" }]}
            />
            <DevelopersView />
        </>
    );
}
