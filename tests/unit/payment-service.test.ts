/**
 * Payment workflow logic with a fake in-memory store (no database needed).
 * The real database rules are tested separately in tests/db.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.MOCK_WEBHOOK_SECRET = "unit-test-mock-webhook-secret";

import { handleWebhook, refreshPaymentStatus, startCheckout, type PaymentStore } from "@/lib/payments/service";
import { buildMockWebhook, mockProvider } from "@/lib/payments/providers/mock";
import type { VerifiedPaymentEvent } from "@/lib/payments/types";
import type { CheckoutData } from "@/lib/validations/checkout";
import type { PaymentStatus } from "@/types";

class FakeStore implements PaymentStore {
  tx = new Map<string, { status: PaymentStatus; amount: number; key: string; created_at: string }>();
  events = new Set<string>();
  counter = 0;

  async startContribution(input: CheckoutData & { provider_name: string }) {
    for (const [reference, t] of this.tx) if (t.key === input.idempotency_key) return { reference, status: t.status, amount: t.amount, currency: "RWF", is_new: false };
    const reference = `TM-${String(++this.counter).padStart(16, "0")}`;
    this.tx.set(reference, { status: "pending", amount: input.amount, key: input.idempotency_key, created_at: new Date().toISOString() });
    return { reference, status: "pending" as const, amount: input.amount, currency: "RWF", is_new: true };
  }
  async recordResult(_provider: string, e: VerifiedPaymentEvent) {
    const t = this.tx.get(e.reference)!;
    if (this.events.has(e.eventId)) return { outcome: "duplicate", status: t.status };
    this.events.add(e.eventId);
    if (t.status !== "pending" || e.status === "pending") return { outcome: "unchanged", status: t.status };
    t.status = e.status;
    return { outcome: "updated", status: t.status };
  }
  async getStatus(reference: string) {
    const t = this.tx.get(reference);
    return t ? { status: t.status, provider_name: "mock", created_at: t.created_at } : null;
  }
}

const base: CheckoutData = {
  slug: "aline-and-eric-wedding", campaign_item_id: null, amount: 10000, contributor_name: "Grace",
  contributor_email: null, contributor_phone: "0781234567", message: null, is_anonymous: false,
  payment_method: "mtn_momo", idempotency_key: "key-0000000000000001",
};

let store: FakeStore;
beforeEach(() => { store = new FakeStore(); });

describe("startCheckout with the mock provider", () => {
  it("success: the verified webhook marks the payment successful", async () => {
    const r = await startCheckout({ ...base, demo_outcome: "successful" }, { store, provider: mockProvider });
    expect(r).toMatchObject({ status: "successful", isDemo: true });
  });

  it("failure: the payment ends failed", async () => {
    const r = await startCheckout({ ...base, demo_outcome: "failed" }, { store, provider: mockProvider });
    expect(r.status).toBe("failed");
  });

  it("pending: stays pending until the provider confirms", async () => {
    const r = await startCheckout({ ...base, demo_outcome: "pending" }, { store, provider: mockProvider });
    expect(r.status).toBe("pending");
    expect(await refreshPaymentStatus(r.reference, { store, getProvider: () => mockProvider })).toBe("pending");

    // Pretend 30 seconds have passed: the mock provider now reports success.
    store.tx.get(r.reference)!.created_at = new Date(Date.now() - 30_000).toISOString();
    expect(await refreshPaymentStatus(r.reference, { store, getProvider: () => mockProvider })).toBe("successful");
  });

  it("does not charge twice when the same checkout is retried", async () => {
    const initiate = vi.spyOn(mockProvider, "initiatePayment");
    const a = await startCheckout({ ...base, demo_outcome: "successful" }, { store, provider: mockProvider });
    const b = await startCheckout({ ...base, demo_outcome: "successful" }, { store, provider: mockProvider });
    expect(b.reference).toBe(a.reference);
    expect(initiate).toHaveBeenCalledTimes(1);
    initiate.mockRestore();
  });

  it("records a failure when the provider throws", async () => {
    const broken = { ...mockProvider, initiatePayment: async () => { throw new Error("Provider unreachable"); } };
    const r = await startCheckout(base, { store, provider: broken });
    expect(r.status).toBe("failed");
  });

  it("refuses when no provider is configured", async () => {
    await expect(startCheckout(base, { store, provider: null })).rejects.toThrow(/not available/);
  });
});

describe("webhooks", () => {
  it("rejects a webhook with a bad signature and changes nothing", async () => {
    const { reference } = await store.startContribution({ ...base, provider_name: "mock" });
    const webhook = buildMockWebhook({ event_id: "e1", reference, status: "successful", provider_transaction_id: "x", amount: 10000, currency: "RWF", failure_reason: null }, "WRONG-secret-1234567890");
    const res = await handleWebhook(mockProvider, webhook.rawBody, new Headers(webhook.headers), store);
    expect(res.ok).toBe(false);
    expect(store.tx.get(reference)!.status).toBe("pending");
  });

  it("rejects a tampered body even with a valid-looking signature", async () => {
    const { reference } = await store.startContribution({ ...base, provider_name: "mock" });
    const webhook = buildMockWebhook({ event_id: "e2", reference, status: "failed", provider_transaction_id: "x", amount: 10000, currency: "RWF", failure_reason: null });
    const tampered = webhook.rawBody.replace('"failed"', '"successful"');
    const res = await handleWebhook(mockProvider, tampered, new Headers(webhook.headers), store);
    expect(res.ok).toBe(false);
  });

  it("applies a duplicate webhook only once", async () => {
    const { reference } = await store.startContribution({ ...base, provider_name: "mock" });
    const webhook = buildMockWebhook({ event_id: "e3", reference, status: "successful", provider_transaction_id: "x", amount: 10000, currency: "RWF", failure_reason: null });
    const first = await handleWebhook(mockProvider, webhook.rawBody, new Headers(webhook.headers), store);
    const second = await handleWebhook(mockProvider, webhook.rawBody, new Headers(webhook.headers), store);
    expect(first).toMatchObject({ ok: true, outcome: "updated" });
    expect(second).toMatchObject({ ok: true, outcome: "duplicate" });
  });
});

describe("direct (beta) payments", () => {
  it("uses the direct provider for mobile money and refuses cards", async () => {
    const { getProviderForMethod } = await import("@/lib/payments/registry");
    const previous = process.env.NEXT_PUBLIC_PAYMENTS_MODE;
    process.env.NEXT_PUBLIC_PAYMENTS_MODE = "direct";
    try {
      expect(getProviderForMethod("mtn_momo")?.name).toBe("direct");
      expect(getProviderForMethod("airtel_money")?.name).toBe("direct");
      expect(getProviderForMethod("card")).toBeNull();
    } finally {
      process.env.NEXT_PUBLIC_PAYMENTS_MODE = previous;
    }
  });

  it("stays pending after checkout: only the organizer can confirm", async () => {
    const { directProvider } = await import("@/lib/payments/providers/direct");
    const r = await startCheckout({ ...base, idempotency_key: "key-direct-000000001" }, { store, provider: directProvider });
    expect(r).toMatchObject({ status: "pending", isDemo: false });
    expect(await refreshPaymentStatus(r.reference, { store, getProvider: () => directProvider })).toBe("pending");
  });
});
