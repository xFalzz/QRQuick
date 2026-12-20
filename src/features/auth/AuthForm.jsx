"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { getSafeNextPath } from "@/lib/url-validation";
import { useLang } from "@/components/LanguageProvider";
import BrandLogo from "@/components/BrandLogo";

export default function AuthForm({ mode = "login", nextPath = "/dashboard", googleEnabled = false }) {
    const router = useRouter();
    const { pick } = useLang();
    const isRegister = mode === "register";
    const safeNext = getSafeNextPath(nextPath);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError(null);

        if (isRegister && name.trim().length < 2) {
            setError(pick("Please enter your full name (at least 2 characters).", "Masukkan nama lengkap Anda (minimal 2 karakter)."));
            return;
        }
        if (!email.trim() || !email.includes("@")) {
            setError(pick("Please enter a valid email address.", "Masukkan alamat email yang valid."));
            return;
        }
        if (password.length < 8) {
            setError(pick("Password must be at least 8 characters.", "Kata sandi minimal 8 karakter."));
            return;
        }

        setSubmitting(true);
        try {
            if (isRegister) {
                const res = await authClient.signUp.email({
                    name: name.trim(),
                    email: email.trim().toLowerCase(),
                    password,
                    callbackURL: safeNext,
                });
                if (res?.error) {
                    setError(res.error.message || pick("Could not create your account.", "Gagal membuat akun."));
                    return;
                }
            } else {
                const res = await authClient.signIn.email({
                    email: email.trim().toLowerCase(),
                    password,
                    callbackURL: safeNext,
                });
                if (res?.error) {
                    setError(
                        res.error.message ||
                            pick(
                                "Invalid email or password. Please check and try again.",
                                "Email atau kata sandi salah. Silakan periksa kembali.",
                            ),
                    );
                    return;
                }
            }
            router.push(safeNext);
            router.refresh();
        } catch {
            setError(pick("Could not connect to authentication service.", "Tidak dapat terhubung ke layanan autentikasi."));
        } finally {
            setSubmitting(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setError(null);
        setSubmitting(true);
        try {
            const res = await authClient.signIn.social({
                provider: "google",
                callbackURL: safeNext,
            });
            if (res?.error) {
                setError(
                    res.error.message || pick("Google sign-in could not be started.", "Login Google gagal dimulai."),
                );
                setSubmitting(false);
            }
        } catch {
            setError(pick("Google sign-in could not be started.", "Login Google gagal dimulai."));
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
                    {isRegister
                        ? pick("Create your free account", "Buat akun gratis Anda")
                        : pick("Sign in to your dashboard", "Masuk ke dashboard Anda")}
                </h1>
                <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                    {isRegister
                        ? pick(
                              "Sync dynamic QR codes and short links across all devices in Prisma Postgres. Free forever, no credit card required.",
                              "Sinkronkan QR dinamis dan short link lintas perangkat di Prisma Postgres. Gratis selamanya, tanpa kartu kredit.",
                          )
                        : pick(
                              "Access your cloud-synced links, live scan analytics, and account plan status.",
                              "Akses link tersinkronisasi cloud, analitik scan langsung, dan status paket akun Anda.",
                          )}
                </p>

                {googleEnabled ? (
                    <div className="mt-5">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={handleGoogleSignIn}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                        >
                            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                                <path
                                    fill="#4285F4"
                                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                                />
                                <path
                                    fill="#34A853"
                                    d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.39v3.09A12 12 0 0 0 12 24Z"
                                />
                                <path
                                    fill="#FBBC05"
                                    d="M5.39 14.32a7.21 7.21 0 0 1 0-4.64V6.59H1.39a12 12 0 0 0 0 10.82l4-3.09Z"
                                />
                                <path
                                    fill="#EA4335"
                                    d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.39 6.59l4 3.09A7.16 7.16 0 0 1 12 4.75Z"
                                />
                            </svg>
                            {pick("Continue with Google", "Lanjutkan dengan Google")}
                        </button>
                        <div className="my-4 flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
                            <span className="h-px flex-1 bg-[var(--border-hairline)]" />
                            <span>{pick("or with email", "atau dengan email")}</span>
                            <span className="h-px flex-1 bg-[var(--border-hairline)]" />
                        </div>
                    </div>
                ) : null}

                <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                    {isRegister ? (
                        <div className="space-y-1.5">
                            <label htmlFor="auth-name" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Full name", "Nama lengkap")}
                            </label>
                            <input
                                id="auth-name"
                                type="text"
                                autoComplete="name"
                                required
                                className="qr-input"
                                placeholder="Rina Pratama"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                            />
                        </div>
                    ) : null}

                    <div className="space-y-1.5">
                        <label htmlFor="auth-email" className="block text-sm font-medium text-[var(--ink-primary)]">
                            {pick("Email address", "Alamat email")}
                        </label>
                        <input
                            id="auth-email"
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

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="auth-password" className="block text-sm font-medium text-[var(--ink-primary)]">
                                {pick("Password", "Kata sandi")}
                            </label>
                            {!isRegister ? (
                                <Link
                                    href="/forgot-password"
                                    className="text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                                >
                                    {pick("Forgot password?", "Lupa kata sandi?")}
                                </Link>
                            ) : null}
                        </div>
                        <div className="relative">
                            <input
                                id="auth-password"
                                type={showPassword ? "text" : "password"}
                                autoComplete={isRegister ? "new-password" : "current-password"}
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
                                aria-label={
                                    showPassword
                                        ? pick("Hide password", "Sembunyikan kata sandi")
                                        : pick("Show password", "Tampilkan kata sandi")
                                }
                                className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            >
                                {showPassword ? (
                                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                    <Eye className="h-4 w-4" aria-hidden="true" />
                                )}
                            </button>
                        </div>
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
                                {isRegister ? pick("Creating account...", "Membuat akun...") : pick("Signing in...", "Sedang masuk...")}
                            </>
                        ) : (
                            <>
                                {isRegister ? pick("Create Free Account", "Daftar Akun Gratis") : pick("Sign In", "Masuk")}
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </>
                        )}
                    </button>
                </form>

                <div className="mt-5 flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--status-good)]" aria-hidden="true" />
                    <span>
                        {pick(
                            "Sessions are stored securely in PostgreSQL with HTTP-only cookies.",
                            "Sesi disimpan aman di PostgreSQL dengan cookie HTTP-only.",
                        )}
                    </span>
                </div>

                <p className="mt-5 text-center text-sm text-[var(--ink-secondary)]">
                    {isRegister ? (
                        <>
                            {pick("Already have an account?", "Sudah punya akun?")}{" "}
                            <Link
                                href={`/login${safeNext !== "/dashboard" ? `?next=${encodeURIComponent(safeNext)}` : ""}`}
                                className="font-semibold text-[var(--brand-accent)] hover:underline"
                            >
                                {pick("Sign in", "Masuk")}
                            </Link>
                        </>
                    ) : (
                        <>
                            {pick("New to QRQuick?", "Baru di QRQuick?")}{" "}
                            <Link
                                href={`/register${safeNext !== "/dashboard" ? `?next=${encodeURIComponent(safeNext)}` : ""}`}
                                className="font-semibold text-[var(--brand-accent)] hover:underline"
                            >
                                {pick("Create a free account", "Buat akun gratis")}
                            </Link>
                        </>
                    )}
                </p>
            </div>

            <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-[var(--ink-secondary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                {pick(
                    "Need a quick static QR without signing in? Use QR Studio anytime.",
                    "Butuh QR statis cepat tanpa login? Gunakan QR Studio kapan saja.",
                )}
            </p>
        </div>
    );
}
