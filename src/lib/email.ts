import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";

const KEYS = {
  enabled: "smtp.enabled",
  host: "smtp.host",
  port: "smtp.port",
  user: "smtp.user",
  pass: "smtp.pass",
  from: "smtp.from",
} as const;

async function smtpConfig() {
  const rows = await prisma.setting.findMany({
    where: { key: { in: Object.values(KEYS) } },
    select: { key: true, value: true },
  });
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  if (s[KEYS.enabled] !== "true" || !s[KEYS.host] || !s[KEYS.from]) return null;
  const port = parseInt(s[KEYS.port] ?? "587", 10) || 587;
  return {
    host: s[KEYS.host],
    port,
    secure: port === 465,
    auth: s[KEYS.user] ? { user: s[KEYS.user], pass: s[KEYS.pass] ?? "" } : undefined,
    from: s[KEYS.from],
  };
}

export function emailEnabledHint() {
  return "Configure SMTP in Admin → Settings to enable email notifications.";
}

/** Send an email via the admin-configured SMTP settings. Returns false (and
 *  logs) when email isn't configured — callers should treat it as best-effort. */
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const cfg = await smtpConfig().catch(() => null);
  if (!cfg || !to) return false;
  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.auth,
      connectionTimeout: 10_000,
    });
    await transporter.sendMail({ from: cfg.from, to, subject, html });
    return true;
  } catch (e) {
    console.error("[email] send failed:", e instanceof Error ? e.message : e);
    return false;
  }
}

export function emailLayout(title: string, bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#0b0f14;font-family:system-ui,-apple-system,sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px">
    <div style="font-size:18px;font-weight:700;color:#fff;margin-bottom:24px">OutbackServers</div>
    <div style="background:#11161d;border:1px solid #232b36;border-radius:12px;padding:24px">
      <h1 style="margin:0 0 16px;font-size:17px;color:#fff">${title}</h1>
      <div style="font-size:14px;line-height:1.6;color:#aab3c0">${bodyHtml}</div>
    </div>
    <p style="margin-top:20px;font-size:12px;color:#5b6472">You received this because of activity on your OutbackServers account.</p>
  </div></body></html>`;
}
