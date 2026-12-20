import ForgotPasswordForm from "@/features/auth/ForgotPasswordForm";
import { isEmailDeliveryConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Forgot Password | QRQuick",
    description: "Request a secure password reset link for your QRQuick account.",
    robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
    return <ForgotPasswordForm emailConfigured={isEmailDeliveryConfigured()} />;
}
