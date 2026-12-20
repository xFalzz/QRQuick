import ReportAbuseView from "@/components/pages/ReportAbuseView";

export const metadata = {
    title: "Report Abuse",
    description: "Report suspicious, phishing, malware, or impersonation QRQuick short links.",
    alternates: { canonical: "/report" },
};

export default function ReportPage() {
    return <ReportAbuseView />;
}
