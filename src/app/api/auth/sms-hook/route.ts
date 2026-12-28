import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendSms } from "@/lib/notify/channels";

/**
 * POST /api/auth/sms-hook
 *
 * Supabase's "Send SMS" auth hook. When someone signs in with their phone,
 * Supabase calls this endpoint with the code instead of using its own SMS
 * provider, and we text it through Pindo, which delivers well in Rwanda.
 *
 * The request is signed (Standard Webhooks). We check the signature with
 * SEND_SMS_HOOK_SECRET (the "v1,whsec_..." value Supabase shows when you
 * create the hook) and refuse anything else.
 */

const TOLERANCE_SECONDS = 5 * 60;

function fail(status: number, message: string) {
  return NextResponse.json({ error: { http_code: status, message } }, { status });
}

function verify(body: string, headers: Headers, secret: string): boolean {
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  if (!id || !timestamp || !signatures) return false;
  const sentAt = Number(timestamp);
  if (!Number.isFinite(sentAt) || Math.abs(Date.now() / 1000 - sentAt) > TOLERANCE_SECONDS) return false;

  const key = Buffer.from(secret.replace(/^v1,/, "").replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest();
  return signatures.split(" ").some((entry) => {
    const [version, value] = entry.split(",");
    if (version !== "v1" || !value) return false;
    const given = Buffer.from(value, "base64");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

export async function POST(request: Request) {
  const secret = process.env.SEND_SMS_HOOK_SECRET;
  if (!secret) return fail(500, "SMS hook is not configured");

  const body = await request.text();
  if (!verify(body, request.headers, secret)) return fail(401, "Invalid signature");

  let payload: { user?: { phone?: string }; sms?: { otp?: string } };
  try {
    payload = JSON.parse(body);
  } catch {
    return fail(400, "Invalid payload");
  }
  const phone = payload.user?.phone ? `+${payload.user.phone.replace(/^\+/, "")}` : "";
  const otp = payload.sms?.otp ?? "";
  if (!/^\+2507[2389]\d{7}$/.test(phone)) return fail(400, "Only Rwandan MTN and Airtel numbers are supported.");
  if (!/^\d{4,10}$/.test(otp)) return fail(400, "Invalid code");

  const sent = await sendSms(phone, `Your Impano sign-in code is ${otp}. Don't share it with anyone.`);
  if (!sent.ok) return fail(502, "We couldn't send the text message. Please try again.");
  return NextResponse.json({});
}
