import "server-only";
import { site } from "@/config/site";
import { serverDb, serverSecret } from "@/lib/supabase/server-secret";
import { sendEmail, sendSms, type SendResult } from "./channels";

const money = (amount: number, currency = "RWF") => `${currency} ${amount.toLocaleString("en-US")}`;
const firstName = (name: string | null) => (name ?? "").trim().split(/\s+/)[0] || "there";

type Kind = "new_gift" | "reminder";

async function log(owner: string, contribution: string | null, kind: Kind, result: SendResult) {
  await serverDb().rpc("server_log_alert", {
    p_server_secret: serverSecret(),
    p_owner: owner,
    p_contribution: contribution as string,
    p_kind: kind,
    p_channel: result.channel,
    p_ok: result.ok,
    p_detail: result.detail ?? "",
  });
}

/** SMS to the payout number first (that's the phone getting the MoMo message); email as well if they asked for it. */
async function deliver(target: { phone: string | null; email: string | null; wantsEmail: boolean }, sms: string, subject: string, email: string) {
  const results: SendResult[] = [];
  if (target.phone) results.push(await sendSms(target.phone, sms));
  const smsOk = results.some((r) => r.ok);
  // Email when they asked for it, or as a fallback when SMS didn't go out.
  if (target.email && (target.wantsEmail || !smsOk)) results.push(await sendEmail(target.email, subject, email));
  return results.find((r) => r.ok) ?? results[0] ?? { ok: false, channel: "none" as const, detail: "No phone or email" };
}

/**
 * A guest just said they sent money directly to the organizer.
 * Tell the organizer so they can check their MoMo and confirm.
 * Best effort: never throws, never blocks the guest.
 */
export async function alertNewGift(reference: string) {
  try {
    const { data } = await serverDb().rpc("server_gift_alert", { p_server_secret: serverSecret(), p_reference: reference });
    const gift = data?.[0];
    if (!gift || !gift.wants_alerts) return;
    const link = `${site.url}/dashboard/contributions?status=pending`;
    const what = gift.gift_title ? ` for "${gift.gift_title}"` : ` for ${gift.campaign_title}`;
    const amount = money(Number(gift.amount), gift.currency);
    const sms = `Impano: ${gift.giver} says they sent you ${amount}${what}. Check your MoMo, then confirm: ${link}`;
    const email = [
      `Hi ${firstName(gift.owner_name)},`,
      "",
      `${gift.giver} says they sent you ${amount}${what} on your list "${gift.campaign_title}".`,
      "",
      "Check your mobile money messages. If it arrived, tap Received so it shows on your list:",
      link,
      "",
      "If it didn't arrive, tap Not received.",
      "",
      "Impano",
    ].join("\n");
    const result = await deliver(
      { phone: gift.payout_number ?? gift.owner_phone, email: gift.owner_email, wantsEmail: gift.wants_email },
      sms,
      `${gift.giver} sent you ${amount}`,
      email,
    );
    await log(gift.owner_id, gift.contribution_id, "new_gift", result);
  } catch (error) {
    console.error("[alerts] new gift alert failed", error);
  }
}

/** Once a day: remind organizers about gifts still unconfirmed after 24 hours. */
export async function sendReminders(): Promise<{ checked: number; sent: number }> {
  const { data, error } = await serverDb().rpc("server_pending_reminders", { p_server_secret: serverSecret() });
  if (error) throw new Error(error.message);
  let sent = 0;
  const link = `${site.url}/dashboard/contributions?status=pending`;
  for (const row of data ?? []) {
    const count = row.pending_count;
    const gifts = count === 1 ? "1 gift is" : `${count} gifts are`;
    const sms = `Impano: ${gifts} waiting for you to confirm. Guests can't see them on your list until you do: ${link}`;
    const email = [
      `Hi ${firstName(row.owner_name)},`,
      "",
      `${gifts} still waiting for you to confirm on Impano.`,
      "Until you confirm, they don't show on your list, and your guests can't see that their gift arrived.",
      "",
      link,
      "",
      "Impano",
    ].join("\n");
    const result = await deliver({ phone: row.payout_number ?? row.owner_phone, email: row.owner_email, wantsEmail: row.wants_email }, sms, `${gifts} waiting for you`, email);
    await log(row.owner_id, null, "reminder", result);
    if (result.ok) sent += 1;
  }
  return { checked: data?.length ?? 0, sent };
}
