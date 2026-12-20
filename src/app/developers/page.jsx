import DevelopersView from "@/components/pages/DevelopersView";

export const metadata = {
    title: "Developers & REST API Documentation",
    description:
        "Integrate QRQuick dynamic short links, scan analytics, smart device routing, health checks, and AI agent discovery via clean REST JSON endpoints.",
    alternates: { canonical: "/developers" },
};

export default function DevelopersPage() {
    return <DevelopersView />;
}
