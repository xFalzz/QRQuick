import PageSchema from "@/components/PageSchema";
import ReportAbuseView from "@/components/pages/ReportAbuseView";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
    title: "Report Abuse",
    description: "Report suspicious, phishing, malware, spam, or impersonation QRQuick short links directly to our moderation queue.",
    path: "/report",
    keywords: ["Report Suspicious Short Link", "QRQuick Trust and Safety"],
});

export default function ReportPage() {
    return (
        <>
            <PageSchema
                name="Report Abuse on QRQuick"
                description="Submit abuse reports for phishing, malware, or impersonation links to QRQuick moderation."
                path="/report"
                breadcrumbs={[{ name: "Report Abuse", path: "/report" }]}
            />
            <ReportAbuseView />
        </>
    );
}
