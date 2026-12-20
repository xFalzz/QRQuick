import ResetPasswordForm from "@/features/auth/ResetPasswordForm";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Reset Password | QRQuick",
    description: "Set a new password for your QRQuick account.",
    robots: { index: false, follow: false },
};

export default async function ResetPasswordPage({ searchParams }) {
    const params = await searchParams;
    const token = typeof params?.token === "string" ? params.token : "";
    const tokenError = typeof params?.error === "string" ? params.error : "";

    return <ResetPasswordForm token={token} tokenError={tokenError} />;
}
