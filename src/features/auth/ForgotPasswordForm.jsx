"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail, RefreshCw } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { useLang } from "@/components/LanguageProvider";
import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordForm({ emailConfigured = false }) {
    const { pick } = useLang();
    const [email, setEmail] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError(null);

        const trimmed = email.trim().toLowerCase();
        if (!trimmed || !trimmed.includes("@")) {
            setError(pick("Enter a valid account email address.", "Masukkan alamat email akun yang valid."));
            return;
        }

        setSubmitting(true);
        try {
            const redirectTo = `${window.location.origin}/reset-password`;
            const res = await authClient.requestPasswordReset({
                email: trimmed,
                redirectTo,
            });
            if (res?.error) {
                setError(
                    res.error.message ||
                        pick("Could not process password reset request.", "Gagal memproses permintaan reset kata sandi."),
                );
                return;
            }
            setSubmitted(true);
        } catch {
            setError(pick("Could not connect to authentication service.", "Tidak dapat terhubung ke layanan autentikasi."));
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
                    {pick("Reset your password", "Atur ulang kata sandi")}
                </h1>
                <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                    {pick(
                        "Enter the email linked to your QRQuick account. If an account exists, we will send a single-use reset link valid for 1 hour.",
                        "Masukkan email yang terhubung ke akun QRQuick Anda. Jika akun terdaftar, tautan reset sekali pakai (berlaku 1 jam) akan dikirimkan.",
                    )}
                </p>

                {!emailConfigured ? (
                    <div
                        role="status"
                        className="mt-4 rounded-lg border border-[var(--status-warn)] bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-warn)]"
                    >
                        {pick(
                            "Transactional email delivery (Resend) is currently in standby on this server. Add RESEND_API_KEY in Vercel to deliver reset emails automatically.",
                            "Pengiriman email transaksional (Resend) sedang siaga di server ini. Tambahkan RESEND_API_KEY di Vercel agar email reset terkirim otomatis.",
                        )}
                    </div>
                ) : null}

                {submitted ? (
                    <div
                        role="status"
                        className="mt-5 space-y-3 rounded-xl border border-[var(--status-good)] bg-[var(--status-good-bg)] p-4 text-sm text-[var(--status-good)]"
                    >
                        <div className="flex items-center gap-2 font-bold">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{pick("Reset request recorded", "Permintaan reset diproses")}</span>
                        </div>
                        <p className="text-xs leading-relaxed">
                            {emailConfigured
                                ? pick(
                                      "Check your inbox and spam folder for a password reset link from QRQuick.",
                                      "Periksa kotak masuk dan folder spam Anda untuk tautan reset kata sandi dari QRQuick.",
                                  )
                                : pick(
                                      "Your reset token was generated securely in the database. Configure RESEND_API_KEY to email reset links automatically.",
                                      "Token reset telah dibuat aman di database. Konfigurasikan RESEND_API_KEY agar tautan terkirim ke email Anda.",
                                  )}
                        </p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                        <div className="space-y-1.5">
                            <label htmlFor="forgot-email" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Account email", "Email akun")}
                            </label>
                            <input
                                id="forgot-email"
                                type="email"
                                inputMode="email"
                                autoComplete="email"
                                required
                                className="qr-input"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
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
                            disabled={submitting}
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                        >
                            {submitting ? (
                                <>
                                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                                    {pick("Sending reset link...", "Mengirim tautan reset...")}
                                </>
                            ) : (
                                <>
                                    <Mail className="h-4 w-4" aria-hidden="true" />
                                    {pick("Send Reset Link", "Kirim Tautan Reset")}
                                </>
                            )}
                        </button>
                    </form>
                )}

                <div className="mt-5 text-center">
                    <Link
                        href="/login"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-accent)] hover:underline"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        {pick("Back to Sign In", "Kembali ke Masuk")}
                    </Link>
                </div>
            </div>
        </div>
    );
}
