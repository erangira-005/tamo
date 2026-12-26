import type { PaymentProvider } from "../types";

/**
 * DIRECT-TO-ORGANIZER payments (beta mode).
 *
 * The guest sends mobile money straight to the organizer's own number, as
 * people already do in WhatsApp groups, then tells us they've sent it.
 * Impano never touches the money: there is nothing to "collect", and no
 * webhook. The contribution stays PENDING until the organizer confirms they
 * received it (confirm_direct_contribution in the database). Only then does
 * it count towards the campaign's total.
 */
export const directProvider: PaymentProvider = {
  name: "direct",
  displayName: "Sent directly to the organizer",
  isDemo: false,
  supportedMethods: ["mtn_momo", "airtel_money"],

  isConfigured() {
    return process.env.NEXT_PUBLIC_PAYMENTS_MODE === "direct";
  },

  async initiatePayment() {
    // Nothing to start: the guest has already sent the money themselves.
    return { providerTransactionId: null, nextAction: { type: "none" } };
  },

  async verifyWebhook() {
    return null; // there are no webhooks for direct payments
  },

  async queryPaymentStatus() {
    return null; // only the organizer can confirm, in their dashboard
  },
};
