import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailResult {
  ok: boolean;
  id?: string;
  error?: string;
}

const RESEND_API_URL = "https://api.resend.com/emails";
const FROM_ADDRESS = "OpenTracker <noreply@opentracker.app>";

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shell(content: string, preview: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>OpenTracker</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,sans-serif;color:#e7e7ea;">
<span style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preview)}</span>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#0a0a0c;padding:32px 16px;">
<tr><td align="center">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="max-width:560px;background:#131316;border:1px solid #1f1f25;border-radius:16px;padding:40px;">
<tr><td>
<div style="font-size:13px;letter-spacing:0.18em;text-transform:uppercase;color:#6b6b75;margin-bottom:24px;">OpenTracker</div>
${content}
<div style="margin-top:32px;padding-top:24px;border-top:1px solid #1f1f25;font-size:12px;color:#6b6b75;line-height:1.6;">
You are receiving this because you have an OpenTracker account. If this wasn't you, you can safely ignore this email.
</div>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function primaryButton(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
<tr><td style="background:#3b82f6;border-radius:10px;">
<a href="${href}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">${escapeHtml(label)}</a>
</td></tr>
</table>`;
}

function paragraph(text: string): string {
  return `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#d4d4d8;">${text}</p>`;
}

function heading(text: string): string {
  return `<h1 style="margin:0 0 8px 0;font-size:24px;font-weight:700;color:#fafafa;line-height:1.3;">${escapeHtml(text)}</h1>`;
}

export function verificationEmail(params: {
  url: string;
  name?: string | null;
}): EmailMessage {
  const greeting = params.name ? `Hi ${params.name},` : "Hi,";
  const html = shell(
    `${heading("Verify your email")}
${paragraph(greeting)}
${paragraph("Welcome to OpenTracker. Confirm your email to unlock your trading journal, risk engine, and AI coach.")}
${primaryButton(params.url, "Verify email")}`,
    "Welcome to OpenTracker. Confirm your email to unlock your trading journal, risk engine, and AI coach."
  );
  return {
    to: "",
    subject: "Verify your OpenTracker email",
    html,
    text: `${greeting}\n\nWelcome to OpenTracker. Confirm your email by visiting:\n${params.url}`,
  };
}

export function passwordResetEmail(params: {
  url: string;
  name?: string | null;
}): EmailMessage {
  const greeting = params.name ? `Hi ${params.name},` : "Hi,";
  const html = shell(
    `${heading("Reset your password")}
${paragraph(greeting)}
${paragraph("We received a request to reset your OpenTracker password. The link below expires in 1 hour.")}
${primaryButton(params.url, "Reset password")}
${paragraph("If you didn't request this, you can safely ignore this email. Your password will stay the same.")}`,
    "Reset your OpenTracker password. The link expires in 1 hour."
  );
  return {
    to: "",
    subject: "Reset your OpenTracker password",
    html,
    text: `${greeting}\n\nReset your OpenTracker password by visiting:\n${params.url}\n\nThis link expires in 1 hour. If you didn't request this, ignore this email.`,
  };
}

export function twoFactorEnabledEmail(params: {
  name?: string | null;
}): EmailMessage {
  const greeting = params.name ? `Hi ${params.name},` : "Hi,";
  const html = shell(
    `${heading("Two-factor authentication is on")}
${paragraph(greeting)}
${paragraph("Two-factor authentication is now active on your OpenTracker account. You'll need your authenticator app whenever you sign in.")}
${paragraph("We've also given you 10 backup codes. Keep them somewhere safe — each one can only be used once.")}`,
    "Two-factor authentication is now active on your OpenTracker account."
  );
  return {
    to: "",
    subject: "Two-factor authentication enabled",
    html,
    text: `${greeting}\n\nTwo-factor authentication is now active on your OpenTracker account. Use backup codes if you lose access to your authenticator app.`,
  };
}

export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) {
    if (env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.info("[email] (dev) would send:", {
        to: message.to,
        subject: message.subject,
      });
      return { ok: true, id: "dev-console" };
    }
    console.error("[email] RESEND_API_KEY missing in production");
    return { ok: false, error: "Email service not configured" };
  }
  try {
    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.error("[email] Resend error:", response.status, errorText);
      return { ok: false, error: "Email send failed" };
    }
    const data = (await response.json()) as { id?: string };
    return { ok: true, id: data.id };
  } catch (err) {
    console.error("[email] Send exception:", err);
    return { ok: false, error: "Email send exception" };
  }
}

export async function sendVerificationEmail(params: {
  userId: string;
  email: string;
  name?: string | null;
}): Promise<EmailResult> {
  const token = await prisma.verificationToken.create({
    data: {
      identifier: params.userId,
      token: cryptoRandomToken(),
      expires: new Date(Date.now() + 1000 * 60 * 60 * 24),
    },
  });
  const url = `${env.NEXTAUTH_URL ?? "http://localhost:3000"}/verify-email/${token.token}`;
  const message = { ...verificationEmail({ url, name: params.name }), to: params.email };
  return sendEmail(message);
}

export async function sendPasswordResetEmail(params: {
  userId: string;
  email: string;
  name?: string | null;
}): Promise<EmailResult> {
  const token = await prisma.verificationToken.create({
    data: {
      identifier: `${params.userId}:reset`,
      token: cryptoRandomToken(),
      expires: new Date(Date.now() + 1000 * 60 * 60),
    },
  });
  const url = `${env.NEXTAUTH_URL ?? "http://localhost:3000"}/reset-password/${token.token}`;
  const message = { ...passwordResetEmail({ url, name: params.name }), to: params.email };
  return sendEmail(message);
}

export async function sendTwoFactorEnabledEmail(params: {
  email: string;
  name?: string | null;
}): Promise<EmailResult> {
  const message = { ...twoFactorEnabledEmail({ name: params.name }), to: params.email };
  return sendEmail(message);
}

function cryptoRandomToken(): string {
  return randomBytes(32).toString("hex");
}
