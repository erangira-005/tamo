import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { PaymentStatus, PaymentStatusInfo } from "@/types";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { CheckoutError, type PaymentStore, type StartedPayment } from "./service";

/**
 * The real PaymentStore: calls the database payment functions.
 *
 * It uses the public key WITHOUT any user session, plus the server secret
 * (PAYMENTS_SERVER_SECRET). The database only accepts start/record calls
 * that carry that secret, so a browser can never fake a payment result.
 * The secret exists only in server environment variables.
 */
function getServerSecret() {
  const secret = process.env.PAYMENTS_SERVER_SECRET;
  if (!secret) throw new Error("PAYMENTS_SERVER_SECRET is not set");
  return secret;
}

function db() {
  const { url, key } = getSupabaseEnv();
  return createSupabaseClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Turn database errors into messages a contributor can understand. */
function friendly(message: string): string {
  if (/not accepting|deadline|fully funded|still needed|Amount must|not part of this campaign|Name is required/i.test(message)) {
    return message.replace(/^.*?ERROR:\s*/, "");
  }
  if (/Campaign not found/i.test(message)) return "This campaign could not be found.";
  return "We could not start this payment. Please try again.";
}

export const supabasePaymentStore: PaymentStore = {
  async startContribution(input) {
    const { data, error } = await db().rpc("start_contribution", {
      p_server_secret: getServerSecret(),
      p_slug: input.slug,
      p_campaign_item_id: input.campaign_item_id as string,
      p_amount: input.amount,
      p_contributor_name: input.contributor_name,
      p_contributor_email: input.contributor_email as string,
      p_contributor_phone: input.contributor_phone as string,
      p_message: input.message as string,
      p_is_anonymous: input.is_anonymous,
      p_payment_method: input.payment_method,
      p_provider_name: input.provider_name,
      p_idempotency_key: input.idempotency_key,
    });
    if (error) throw new CheckoutError(friendly(error.message));
    const result = data as unknown as StartedPayment;
    return { ...result, amount: Number(result.amount) };
  },

  async recordResult(providerName, event) {
    const { data, error } = await db().rpc("record_payment_result", {
      p_server_secret: getServerSecret(),
      p_provider_name: providerName,
      p_provider_event_id: event.eventId,
      p_provider_reference: event.reference,
      p_status: event.status,
      p_provider_transaction_id: event.providerTransactionId,
      p_amount: event.amount,
      p_currency: event.currency,
      p_failure_reason: event.failureReason,
    });
    if (error) throw new Error(`Could not record payment result: ${error.message}`);
    return data as unknown as { outcome: string; status: PaymentStatus };
  },

  async getStatus(reference) {
    return getPaymentStatus(reference);
  },
};

export async function getPaymentStatus(reference: string): Promise<PaymentStatusInfo | null> {
  if (!/^TM-[0-9A-Z]{6,20}$/.test(reference)) return null;
  const { data, error } = await db().rpc("get_payment_status", { p_reference: reference });
  if (error || !data) return null;
  return data as unknown as PaymentStatusInfo;
}
