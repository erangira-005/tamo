import type { PaymentProvider } from "../types";
import type { PaymentMethod } from "@/types";

/**
 * Placeholders for the real providers.
 *
 * These intentionally do NOTHING. They exist so the architecture is ready,
 * but no API endpoints have been invented. Before any of these can be
 * implemented you need: a signed agreement and sandbox credentials from the
 * provider, their official API documentation, a direct-settlement
 * arrangement to organizers, and confirmation of regulatory requirements
 * with the National Bank of Rwanda. See docs/PAYMENT_INTEGRATION.md.
 */
function placeholder(name: string, displayName: string, methods: PaymentMethod[]): PaymentProvider {
  const notReady = () => {
    throw new Error(`${displayName} is not integrated yet. See docs/PAYMENT_INTEGRATION.md.`);
  };
  return {
    name,
    displayName,
    isDemo: false,
    supportedMethods: methods,
    isConfigured: () => false,
    initiatePayment: async () => notReady(),
    verifyWebhook: async () => null, // reject every webhook until implemented
    queryPaymentStatus: async () => null,
  };
}

export const mtnMomoProvider = placeholder("mtn_momo", "MTN Mobile Money", ["mtn_momo"]);
export const airtelMoneyProvider = placeholder("airtel_money", "Airtel Money", ["airtel_money"]);
export const cardProvider = placeholder("card_processor", "Visa / Mastercard", ["card"]);
