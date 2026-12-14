import { randomUUID } from "node:crypto";
import { signPayload, verifySignature } from "../signature";
import type { InitiatePaymentRequest, InitiatePaymentResult, PaymentProvider, VerifiedPaymentEvent } from "../types";

/**
 * ⚠️  MOCK / DEMO PAYMENT PROVIDER ⚠️
 *
 * Simulates a mobile-money style provider so the whole contribution flow can
 * be built and tested. It NEVER contacts a real payment network and NEVER
 * moves money. Every transaction it creates is stored with is_demo = true.
 *
 * Outcomes:
 *   successful -> immediately "sends" a signed success webhook
 *   failed     -> immediately "sends" a signed failure webhook
 *   pending    -> sends nothing; the payment stays pending and resolves as
 *                 successful when its status is checked after PENDING_SECONDS
 *                 (like a customer approving the prompt a bit later)
 */
export const MOCK_SIGNATURE_HEADER = "x-mock-signature";
export const PENDING_SECONDS = 20;

function getWebhookSecret(): string {
  const secret = process.env.MOCK_WEBHOOK_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("MOCK_WEBHOOK_SECRET is not set (needed even in demo mode to sign simulated webhooks).");
  }
  return secret;
}

interface MockWebhookBody {
  event_id: string;
  reference: string;
  status: "successful" | "failed";
  provider_transaction_id: string;
  amount: number;
  currency: string;
  failure_reason: string | null;
}

export function buildMockWebhook(body: MockWebhookBody, secret = getWebhookSecret()) {
  const rawBody = JSON.stringify(body);
  return { rawBody, headers: { [MOCK_SIGNATURE_HEADER]: signPayload(rawBody, secret), "content-type": "application/json" } };
}

export const mockProvider: PaymentProvider = {
  name: "mock",
  displayName: "Demo payments (no real money)",
  isDemo: true,
  supportedMethods: ["mtn_momo", "airtel_money", "card"],

  isConfigured() {
    // The mock provider must never run when the app is in live payments mode.
    return process.env.NEXT_PUBLIC_PAYMENTS_MODE !== "live" && Boolean(process.env.MOCK_WEBHOOK_SECRET);
  },

  async initiatePayment(request: InitiatePaymentRequest): Promise<InitiatePaymentResult> {
    const providerTransactionId = `MOCK-${randomUUID().slice(0, 8).toUpperCase()}`;
    const outcome = request.demoOutcome ?? "successful";
    const nextAction =
      request.method === "card"
        ? ({ type: "none" } as const)
        : ({ type: "approve_on_phone", message: "Demo: no prompt is sent to any phone." } as const);

    if (outcome === "pending") {
      return { providerTransactionId, nextAction };
    }

    return {
      providerTransactionId,
      nextAction,
      simulatedWebhook: buildMockWebhook({
        event_id: `mock-evt-${randomUUID()}`,
        reference: request.reference,
        status: outcome,
        provider_transaction_id: providerTransactionId,
        amount: request.amount,
        currency: request.currency,
        failure_reason: outcome === "failed" ? "Demo: the payment was declined" : null,
      }),
    };
  },

  async verifyWebhook(rawBody: string, headers: Headers): Promise<VerifiedPaymentEvent | null> {
    if (!verifySignature(rawBody, headers.get(MOCK_SIGNATURE_HEADER), getWebhookSecret())) return null;
    let body: MockWebhookBody;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return null;
    }
    if (!body.event_id || !body.reference || !["successful", "failed"].includes(body.status)) return null;
    return {
      eventId: body.event_id,
      reference: body.reference,
      status: body.status,
      providerTransactionId: body.provider_transaction_id ?? null,
      amount: typeof body.amount === "number" ? body.amount : null,
      currency: body.currency ?? null,
      failureReason: body.failure_reason ?? null,
    };
  },

  async queryPaymentStatus(reference: string, context: { createdAt: string }): Promise<VerifiedPaymentEvent | null> {
    const ageSeconds = (Date.now() - new Date(context.createdAt).getTime()) / 1000;
    if (ageSeconds < PENDING_SECONDS) {
      return { eventId: `mock-poll-pending-${reference}`, reference, status: "pending", providerTransactionId: null, amount: null, currency: null, failureReason: null };
    }
    // Deterministic event id: polling many times can only apply this once.
    return { eventId: `mock-poll-final-${reference}`, reference, status: "successful", providerTransactionId: null, amount: null, currency: null, failureReason: null };
  },
};
