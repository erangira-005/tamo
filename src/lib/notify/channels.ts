import "server-only";

/**
 * Sending SMS and email.
 *
 * SMS goes through Pindo (pindo.io, a Rwandan SMS service).
 * Email goes through Resend (resend.com).
 *
 * Both are optional: with no keys set, nothing is sent, the attempt is
 * logged as channel "none", and the app keeps working (organizers still
 * see everything in their dashboard). Keys live only in server environment
 * variables — never in the browser.
 *
 *   PINDO_API_TOKEN   your Pindo API token
 *   SMS_SENDER_ID     the sender name shown on the phone (default "Impano";
 *                     must be approved in your Pindo account)
 *   RESEND_API_KEY    your Resend API key
 *   EMAIL_FROM        e.g. "Impano <hello@impano.rw>" (a domain verified in Resend)
 */

export type SendResult = { ok: boolean; channel: "sms" | "email" | "none"; detail?: string };

export const smsConfigured = () => Boolean(process.env.PINDO_API_TOKEN);
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Send one SMS. `to` must be in +2507XXXXXXXX form. Never throws. */
export async function sendSms(to: string, text: string): Promise<SendResult> {
  const token = process.env.PINDO_API_TOKEN;
  if (!token) return { ok: false, channel: "none", detail: "SMS not configured" };
  if (!/^\+2507[2389]\d{7}$/.test(to)) return { ok: false, channel: "sms", detail: "Invalid number" };
  try {
    const response = await fetch("https://api.pindo.io/v1/sms/", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ to, text: text.slice(0, 459), sender: process.env.SMS_SENDER_ID || "Impano" }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false, channel: "sms", detail: `Pindo ${response.status}` };
    return { ok: true, channel: "sms" };
  } catch (error) {
    return { ok: false, channel: "sms", detail: error instanceof Error ? error.message : "SMS failed" };
  }
}

/** Send one plain email. Never throws. */
export async function sendEmail(to: string, subject: string, text: string): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { ok: false, channel: "none", detail: "Email not configured" };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false, channel: "email", detail: `Resend ${response.status}` };
    return { ok: true, channel: "email" };
  } catch (error) {
    return { ok: false, channel: "email", detail: error instanceof Error ? error.message : "Email failed" };
  }
}
