"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, RefreshCw, Users } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { safeReadJson } from "@/lib/utils";

export default function AcceptInviteClient({ token, signedInEmail }) {
    const router = useRouter();
    const { pick } = useLang();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [joined, setJoined] = useState(null);

    const handleAccept = async () => {
        setBusy(true);
        setError(null);
        try {
            const res = await fetch("/api/workspaces/invites/accept", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token }),
                signal: AbortSignal.timeout(10_000),
            });
            const data = await safeReadJson(res);
            if (!res.ok) {
                setError(data?.message || pick("Could not accept invitation.", "Gagal menerima undangan."));
                return;
            }
            setJoined(data.workspace);
            setTimeout(() => router.push("/dashboard"), 1500);
        } catch {
            setError(pick("Network error accepting invitation.", "Kesalahan jaringan saat menerima undangan."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="mx-auto flex min-h-[65vh] max-w-md flex-col justify-center px-4 py-12 sm:px-6">
            <div className="proof-frame rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center shadow-xs sm:p-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-accent)]">
                    <Users className="h-6 w-6" aria-hidden="true" />
                </div>
                <h1 className="mt-4 font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--ink-primary)]">
                    {pick("Workspace Invitation", "Undangan Tim Workspace")}
                </h1>
                <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                    {signedInEmail
                        ? pick(
                              `Signed in as ${signedInEmail}. Accept below to join this QRQuick team workspace.`,
                              `Masuk sebagai ${signedInEmail}. Terima di bawah untuk bergabung ke workspace tim QRQuick ini.`,
                          )
                        : pick(
                              "Sign in or create an account with the invited email address to join this team workspace.",
                              "Masuk atau daftar akun dengan email yang diundang untuk bergabung ke workspace tim ini.",
                          )}
                </p>

                {error ? (
                    <div
                        role="alert"
                        className="mt-4 rounded-lg border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-left text-xs font-medium text-[var(--status-danger)]"
                    >
                        {error}
                    </div>
                ) : null}

                {joined ? (
                    <div
                        role="status"
                        className="mt-5 flex items-center justify-center gap-2 rounded-lg border border-[var(--status-good)] bg-[var(--status-good-bg)] px-4 py-3 text-sm font-semibold text-[var(--status-good)]"
                    >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                            {pick(`Joined "${joined.name}"! Redirecting...`, `Bergabung ke "${joined.name}"! Mengalihkan...`)}
                        </span>
                    </div>
                ) : signedInEmail ? (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={handleAccept}
                        className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                    >
                        {busy ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                        {busy ? pick("Joining workspace...", "Bergabung...") : pick("Accept & Join Workspace", "Terima & Gabung Workspace")}
                    </button>
                ) : (
                    <div className="mt-6 flex flex-col gap-2.5">
                        <Link
                            href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
                            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                        >
                            {pick("Sign In to Accept", "Masuk untuk Menerima")}
                        </Link>
                        <Link
                            href={`/register?next=${encodeURIComponent(`/invite/${token}`)}`}
                            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[var(--border-strong)] px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                            {pick("Create Free Account", "Buat Akun Gratis")}
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}
