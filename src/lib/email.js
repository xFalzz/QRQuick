/**
 * Transactional Email Delivery via Resend HTTP API (zero extra npm dependency).
 * Gracefully degrades when RESEND_API_KEY is not yet configured.
 */

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export function isEmailDeliveryConfigured() {
    const key = process.env.RESEND_API_KEY?.trim();
    return Boolean(key && key.length > 8);
}

function getFromAddress() {
    return process.env.RESEND_FROM_EMAIL?.trim() || "QRQuick <onboarding@resend.dev>";
}

function escapeHtml(value = "") {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function renderBrandedEmail({ title, preheader, bodyLines, buttonLabel, buttonUrl, footnote }) {
    const safeTitle = escapeHtml(title);
    const safeUrl = escapeHtml(buttonUrl);
    const safeBtn = escapeHtml(buttonLabel);
    const paragraphs = bodyLines
        .map((line) => `<p style="margin:0 0 14px;color:#52524C;font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`)
        .join("");

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:24px 16px;background:#F7F6F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#141413;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader || title)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#FFFFFF;border:1px solid #DDD9CE;border-radius:12px;">
    <tr>
      <td style="padding:28px 28px 16px;">
        <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#1D4ED8;margin-bottom:8px;">QRQuick</div>
        <h1 style="margin:0 0 14px;font-size:22px;line-height:1.25;color:#141413;">${safeTitle}</h1>
        ${paragraphs}
        ${
            buttonUrl
                ? `<div style="margin:22px 0;">
          <a href="${safeUrl}" style="display:inline-block;background:#1D4ED8;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:8px;">${safeBtn}</a>
        </div>
        <p style="margin:0 0 14px;color:#76736B;font-size:12px;word-break:break-all;">Or open this link directly:<br/>${safeUrl}</p>`
                : ""
        }
        <hr style="border:0;border-top:1px solid #DDD9CE;margin:20px 0 14px;" />
        <p style="margin:0;color:#76736B;font-size:12px;line-height:1.5;">${escapeHtml(
            footnote || "If you did not request this email, you can safely ignore it.",
        )}</p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendTransactionalEmail({ to, subject, html, text }) {
    if (!isEmailDeliveryConfigured()) {
        console.warn(`[QRQuick Email] RESEND_API_KEY not configured. Skipped sending "${subject}".`);
        return { sent: false, configured: false };
    }

    try {
        const response = await fetch(RESEND_ENDPOINT, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                from: getFromAddress(),
                to: Array.isArray(to) ? to : [to],
                subject,
                html,
                text,
            }),
            signal: AbortSignal.timeout(8_000),
        });

        if (!response.ok) {
            const errText = await response.text().catch(() => "");
            console.error(`[QRQuick Email] Resend HTTP ${response.status}:`, errText.slice(0, 300));
            return { sent: false, configured: true, status: response.status };
        }

        const data = await response.json().catch(() => ({}));
        return { sent: true, configured: true, id: data?.id || null };
    } catch (error) {
        console.error("[QRQuick Email] Failed to send email:", error?.message || error);
        return { sent: false, configured: true };
    }
}

export async function sendPasswordResetEmail({ to, name, resetUrl }) {
    const greeting = name ? `Hi ${name},` : "Hi,";
    const html = renderBrandedEmail({
        title: "Reset your QRQuick password",
        preheader: "Use this secure link to set a new password for your QRQuick account.",
        bodyLines: [
            greeting,
            "We received a request to reset the password for your QRQuick account.",
            "This link expires in 1 hour and can only be used once.",
        ],
        buttonLabel: "Reset Password",
        buttonUrl: resetUrl,
        footnote: "If you did not request a password reset, no changes were made to your account.",
    });

    const text = `${greeting}\n\nReset your QRQuick password using this link (expires in 1 hour):\n${resetUrl}\n\nIf you did not request this, ignore this email.`;
    return sendTransactionalEmail({
        to,
        subject: "Reset your QRQuick password",
        html,
        text,
    });
}

export async function sendEmailVerificationEmail({ to, name, verifyUrl }) {
    const greeting = name ? `Hi ${name},` : "Hi,";
    const html = renderBrandedEmail({
        title: "Verify your QRQuick email address",
        preheader: "Confirm your email to protect your QRQuick account and enable full team access.",
        bodyLines: [
            greeting,
            "Please verify your email address for QRQuick to secure your cloud dashboard, team invites, and API keys.",
        ],
        buttonLabel: "Verify Email Address",
        buttonUrl: verifyUrl,
        footnote: "If you did not create a QRQuick account, you can safely ignore this email.",
    });

    const text = `${greeting}\n\nVerify your QRQuick email address:\n${verifyUrl}\n\nIf you did not create this account, ignore this email.`;
    return sendTransactionalEmail({
        to,
        subject: "Verify your QRQuick email",
        html,
        text,
    });
}

export async function sendWorkspaceInviteEmail({ to, inviterName, workspaceName, role, inviteUrl }) {
    const html = renderBrandedEmail({
        title: `You're invited to join ${workspaceName} on QRQuick`,
        preheader: `${inviterName} invited you as ${role} on QRQuick.`,
        bodyLines: [
            `${inviterName} invited you to collaborate in the "${workspaceName}" workspace on QRQuick with the ${role} role.`,
            "Sign in with this email address to accept the invitation and manage shared dynamic QR codes and campaign folders.",
        ],
        buttonLabel: "Accept Workspace Invitation",
        buttonUrl: inviteUrl,
        footnote: "This invitation expires in 7 days. If you were not expecting it, ignore this email.",
    });

    const text = `${inviterName} invited you to join "${workspaceName}" (${role}) on QRQuick.\n\nAccept invitation:\n${inviteUrl}\n\nExpires in 7 days.`;
    return sendTransactionalEmail({
        to,
        subject: `Invitation to ${workspaceName} on QRQuick`,
        html,
        text,
    });
}
