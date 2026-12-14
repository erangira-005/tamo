/**
 * PAYMENT WORKFLOW (server only)
 *
 *  1. startCheckout() asks the database to create a PENDING contribution and
 *     a PENDING transaction (atomic, idempotent).
 *  2. It asks the provider to collect the money.
 *  3. The provider reports back through a webhook. handleWebhook() verifies
 *     the signature and passes the verified result to the database.
 *  4. The database moves the payment to successful/failed exactly once.
 *     Only successful payments count towards totals.
 *
 * The browser NEVER tells us a payment succeeded. It only gets told what the
 * database says, after verification.
 *
 * The functions take a `store` (database access) so they can be unit tested
 * with a fake store — see tests/unit/payment-service.test.ts.
 */
import type { CheckoutData } from "@/lib/validations/checkout";
import { normalizeRwandaPhone } from "@/lib/validations/checkout";
import type { PaymentStatus } from "@/types";
import type { PaymentProvider, VerifiedPaymentEvent } from "./types";

export interface StartedPayment {
  reference: string;
  status: PaymentStatus;
  amount: number;
  currency: string;
  is_new: boolean;
}

export interface PaymentStore {
  startContribution(input: CheckoutData & { provider_name: string }): Promise<StartedPayment>;
  recordResult(providerName: string, event: VerifiedPaymentEvent): Promise<{ outcome: string; status: PaymentStatus }>;
  getStatus(reference: string): Promise<{ status: PaymentStatus; provider_name: string; created_at: string } | null>;
}

export class CheckoutError extends Error {
  constructor(message: string, readonly httpStatus = 400) {
    super(message);
  }
}

export interface CheckoutResult {
  reference: string;
  status: PaymentStatus;
  isDemo: boolean;
}

export async function startCheckout(
  data: CheckoutData,
  deps: { store: PaymentStore; provider: PaymentProvider | null },
): Promise<CheckoutResult> {
  const { store, provider } = deps;
  if (!provider) {
    throw new CheckoutError("This payment method is not available yet.", 503);
  }

  const phone = data.contributor_phone ? normalizeRwandaPhone(data.contributor_phone) : null;
  const started = await store.startContribution({ ...data, contributor_phone: phone, provider_name: provider.name });

  // A retry of a checkout we already started: don't charge twice — just report.
  if (!started.is_new) {
    return { reference: started.reference, status: started.status, isDemo: provider.isDemo };
  }

  let initiated;
  try {
    initiated = await provider.initiatePayment({
      reference: started.reference,
      amount: started.amount,
      currency: started.currency,
      method: data.payment_method,
      phone,
      payerName: data.contributor_name,
      demoOutcome: provider.isDemo ? data.demo_outcome : undefined,
    });
  } catch (error) {
    // The provider refused or was unreachable: record a failure we generated.
    const result = await store.recordResult(provider.name, {
      eventId: `initiate-failed-${started.reference}`,
      reference: started.reference,
      status: "failed",
      providerTransactionId: null,
      amount: null,
      currency: null,
      failureReason: error instanceof Error ? error.message.slice(0, 200) : "Could not reach the payment provider",
    });
    return { reference: started.reference, status: result.status, isDemo: provider.isDemo };
  }

  // Demo only: deliver the simulated webhook through the real verification path.
  if (initiated.simulatedWebhook) {
    await handleWebhook(provider, initiated.simulatedWebhook.rawBody, new Headers(initiated.simulatedWebhook.headers), store);
  }

  const current = await store.getStatus(started.reference);
  return { reference: started.reference, status: current?.status ?? "pending", isDemo: provider.isDemo };
}

/**
 * Verify and apply a provider webhook.
 * Returns ok=false for anything we cannot authenticate.
 */
export async function handleWebhook(provider: PaymentProvider, rawBody: string, headers: Headers, store: PaymentStore) {
  const event = await provider.verifyWebhook(rawBody, headers);
  if (!event) {
    return { ok: false as const, reason: "invalid_signature" };
  }
  const result = await store.recordResult(provider.name, event);
  return { ok: true as const, ...result };
}

/**
 * Used by the pending page: if the payment is still pending, ask the provider
 * (server to server) and apply any final result.
 */
export async function refreshPaymentStatus(
  reference: string,
  deps: { store: PaymentStore; getProvider: (name: string) => PaymentProvider | null },
): Promise<PaymentStatus | null> {
  const current = await deps.store.getStatus(reference);
  if (!current) return null;
  if (current.status !== "pending") return current.status;

  const provider = deps.getProvider(current.provider_name);
  if (!provider) return current.status;

  const event = await provider.queryPaymentStatus(reference, { createdAt: current.created_at });
  if (!event || event.status === "pending") return "pending";
  const result = await deps.store.recordResult(provider.name, event);
  return result.status;
}
