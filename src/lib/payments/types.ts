/**
 * The contract every payment provider adapter must follow.
 *
 * The rest of the app only talks to this interface, so adding MTN MoMo,
 * Airtel Money or a card processor later means writing one new adapter —
 * not changing the checkout, the database or the pages.
 *
 * See docs/PAYMENT_INTEGRATION.md for the full workflow.
 */
import type { PaymentMethod } from "@/types";

export type FinalOrPendingStatus = "successful" | "failed" | "pending";

export interface InitiatePaymentRequest {
  /** Our reference (TM-XXXXXXXXXXXXXXXX). Send it to the provider as the external id. */
  reference: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  /** E.164 phone, required for mobile money. */
  phone: string | null;
  payerName: string;
  /** DEMO ONLY — the mock provider uses this to simulate an outcome. Real providers ignore it. */
  demoOutcome?: FinalOrPendingStatus;
}

export interface InitiatePaymentResult {
  /** The provider's own id for this payment, if it gives one immediately. */
  providerTransactionId: string | null;
  /** What the contributor should do next. */
  nextAction:
    | { type: "approve_on_phone"; message: string }
    | { type: "redirect"; url: string }
    | { type: "none" };
  /**
   * DEMO ONLY: the mock provider "sends" its webhook by returning it here.
   * The server feeds it through exactly the same verification path a real
   * webhook would take. Real adapters leave this undefined.
   */
  simulatedWebhook?: { rawBody: string; headers: Record<string, string> };
}

/** A payment result we have independently verified (signature or API query). */
export interface VerifiedPaymentEvent {
  /** Unique per provider event — used to ignore duplicate webhooks. */
  eventId: string;
  reference: string;
  status: FinalOrPendingStatus;
  providerTransactionId: string | null;
  amount: number | null;
  currency: string | null;
  failureReason: string | null;
}

export interface PaymentProvider {
  /** Stored in transactions.provider_name, e.g. "mock", "mtn_momo". */
  readonly name: string;
  readonly displayName: string;
  /** True for the mock provider. Demo payments never move real money. */
  readonly isDemo: boolean;
  readonly supportedMethods: PaymentMethod[];

  /** False when credentials/onboarding are missing. Checkout refuses unconfigured providers. */
  isConfigured(): boolean;

  /** Ask the provider to collect money. Must NOT be treated as success. */
  initiatePayment(request: InitiatePaymentRequest): Promise<InitiatePaymentResult>;

  /**
   * Authenticate an incoming webhook (signature, timestamp, allowed IPs …)
   * and translate it. Return null if it cannot be verified — it will be rejected.
   */
  verifyWebhook(rawBody: string, headers: Headers): Promise<VerifiedPaymentEvent | null>;

  /** Ask the provider for the current status (used by the pending page). */
  queryPaymentStatus(reference: string, context: { createdAt: string }): Promise<VerifiedPaymentEvent | null>;
}
