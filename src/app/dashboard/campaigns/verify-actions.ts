"use server";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { serverDb, serverSecret } from "@/lib/supabase/server-secret";
import { sendSms, smsConfigured } from "@/lib/notify/channels";
import { normalizeRwandaPhone } from "@/lib/validations/checkout";

const VALID = /^\+2507[2389]\d{7}$/;

/**
 * Verification is required only once SMS sending is set up: without it
 * there's no way to deliver a code, so organizers are not blocked.
 */
export async function payoutVerificationStatus(rawNumber: string): Promise<{ required: boolean; verified: boolean }> {
  await requireUser();
  const required = smsConfigured();
  const phone = normalizeRwandaPhone(rawNumber ?? "");
  if (!VALID.test(phone)) return { required, verified: false };
  const supabase = await createClient();
  const { data } = await supabase.rpc("payout_number_verified", { p_phone: phone });
  return { required, verified: Boolean(data) };
}

export async function sendPayoutCode(rawNumber: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const phone = normalizeRwandaPhone(rawNumber ?? "");
  if (!VALID.test(phone)) return { ok: false, error: "Enter an MTN or Airtel number like 078 123 4567." };
  if (!smsConfigured()) return { ok: false, error: "Text messages aren't set up yet, so we can't send a code." };

  const { data: code, error } = await serverDb().rpc("server_issue_payout_code", {
    p_server_secret: serverSecret(),
    p_user: user.id,
    p_phone: phone,
  });
  if (error || !code) {
    const message = error?.message ?? "";
    return { ok: false, error: /Too many|Enter an MTN/.test(message) ? message.replace(/^.*?ERROR:\s*/, "") : "We couldn't send a code. Please try again." };
  }
  const sent = await sendSms(phone, `Your Impano code is ${code}. It confirms this number receives gifts on your list. Expires in 10 minutes.`);
  if (!sent.ok) return { ok: false, error: "We couldn't send the text message. Check the number and try again." };
  return { ok: true };
}

export async function confirmPayoutCode(rawNumber: string, code: string): Promise<{ ok: boolean; error?: string }> {
  await requireUser();
  const phone = normalizeRwandaPhone(rawNumber ?? "");
  if (!VALID.test(phone)) return { ok: false, error: "Enter an MTN or Airtel number like 078 123 4567." };
  if (!/^\d{6}$/.test((code ?? "").trim())) return { ok: false, error: "Enter the 6-digit code from the text message." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("verify_payout_code", { p_phone: phone, p_code: code.trim() });
  if (error) return { ok: false, error: error.message.replace(/^.*?ERROR:\s*/, "") };
  if (!data) return { ok: false, error: "That code isn't right. Check the text message and try again." };
  return { ok: true };
}
