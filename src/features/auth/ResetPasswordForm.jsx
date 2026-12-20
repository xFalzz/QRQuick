"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, KeyRound, RefreshCw } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { useLang } from "@/components/LanguageProvider";
import { authClient } from "@/lib/auth-client";

export default function ResetPasswordForm({ token = "", tokenError = "" }) {
    const router = useRouter();
    const { pick } = useLang();

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState(
        tokenError
            ? pick("This reset link is invalid or has expired. Request a new one below.", "Tautan reset ini tidak valid atau sudah kedaluwarsa. Minta tautan baru di bawah.")
            : null,
    );

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError(null);

        if (!token) {
            setError(pick("Missing password reset token. Open the link from your email again.", "Token reset tidak ditemukan. Buka kembali tautan dari email Anda."));
            return;
        }
        if (password.length < 8) {
            setError(pick("New password must be at least 8 characters.", "Kata sandi baru minimal 8 karakter."));
            return;
        }
        if (password !== confirmPassword) {
            setError(pick("Password confirmation does not match.", "Konfirmasi kata sandi tidak cocok."));
            return;
        }

        setSubmitting(true);
        try {
            const res = await authClient.resetPassword({
                newPassword: password,
                token,
            });
            if (res?.error) {
                setError(
                    res.error.message ||
                        pick("Could not reset password. The link may have expired.", "Gagal mengatur ulang kata sandi. Tautan mungkin sudah kedaluwarsa."),
                );
                return;
            }
            setDone(true);
            setTimeout(() => router.push("/login"), 1800);
        } catch {
            setError(pick("Network error resetting password.", "Kesalahan jaringan saat mengatur ulang kata sandi."));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12 sm:px-6">
            <div className="proof-frame rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-8">
                <div className="flex items-center gap-2.5">
                    <BrandLogo size={32} />
                    <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight text-[var(--ink-primary)]">
                        QRQuick
                    </span>
                </div>

                <h1 className="mt-5 font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight text-[var(--ink-primary)]">
                    {pick("Set a new password", "Buat kata sandi baru")}
                </h1>
                <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                    {pick(
                        "Choose a strong password of at least 8 characters to secure your QRQuick account.",
                        "Pilih kata sandi kuat minimal 8 karakter untuk mengamankan akun QRQuick Anda.",
                    )}
                </p>

                {done ? (
                    <div
                        role="status"
                        className="mt-5 space-y-2 rounded-xl border border-[var(--status-good)] bg-[var(--status-good-bg)] p-4 text-sm text-[var(--status-good)]"
                    >
                        <div className="flex items-center gap-2 font-bold">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{pick("Password updated successfully", "Kata sandi berhasil diperbarui")}</span>
                        </div>
                        <p className="text-xs">
                            {pick("Redirecting you to sign in...", "Mengarahkan Anda ke halaman masuk...")}
                        </p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                        <div className="space-y-1.5">
                            <label htmlFor="reset-pw" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("New password", "Kata sandi baru")}
                            </label>
                            <div className="relative">
                                <input
                                    id="reset-pw"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="new-password"
                                    required
                                    minLength={8}
                                    className="qr-input pr-12"
                                    placeholder={pick("At least 8 characters", "Minimal 8 karakter")}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((v) => !v)}
                                    aria-label={showPassword ? pick("Hide password", "Sembunyikan sandi") : pick("Show password", "Tampilkan sandi")}
                                    className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                                >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="reset-pw-confirm" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Confirm new password", "Konfirmasi kata sandi baru")}
                            </label>
                            <input
                                id="reset-pw-confirm"
                                type={showPassword ? "text" : "password"}
                                autoComplete="new-password"
                                required
                                minLength={8}
                                className="qr-input"
                                placeholder={pick("Re-enter new password", "Ketik ulang kata sandi baru")}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                            />
                        </div>

                        {error ? (
                            <div
                                role="alert"
                                className="rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger)]"
                            >
                                {error}
                            </div>
                        ) : null}

                        <button
                            type="submit"
                            disabled={submitting || !token}
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                        >
                            {submitting ? (
                                <>
                                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                    {pick("Updating password...", "Memperbarui kata sandi...")}
                                </>
                            ) : (
                                <>
                                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                                    {pick("Update Password", "Perbarui Kata Sandi")}
                                </>
                            )}
                        </button>
                    </form>
                )}

                <div className="mt-5 flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                    <Link href="/forgot-password" className="font-semibold text-[var(--brand-accent)] hover:underline">
                        {pick("Request new link", "Minta tautan baru")}
                    </Link>
                    <Link href="/login" className="font-semibold text-[var(--brand-accent)] hover:underline">
                        {pick("Sign in", "Masuk")}
                    </Link>
                </div>
            </div>
        </div>
    );
}
