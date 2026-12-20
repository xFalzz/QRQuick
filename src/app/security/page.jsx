import { SecurityView } from "@/components/pages/TrustViews";

export const metadata = {
    title: "Security Architecture",
    description:
        "How QRQuick secures dynamic short links, password gates, QRIS CRC-16 checks, and server-isolated Gemini AI endpoints.",
    alternates: { canonical: "/security" },
};

export default function SecurityPage() {
    return <SecurityView />;
}
