import type { PaymentMethod } from "@/types";
import { mockProvider } from "./providers/mock";
import { airtelMoneyProvider, cardProvider, mtnMomoProvider } from "./providers/unconfigured";
import type { PaymentProvider } from "./types";

const providers: PaymentProvider[] = [mockProvider, mtnMomoProvider, airtelMoneyProvider, cardProvider];

export function getProviderByName(name: string): PaymentProvider | null {
  return providers.find((p) => p.name === name) ?? null;
}

/**
 * Which provider handles a payment method.
 * Demo mode: always the mock provider.
 * Live mode: the real adapter for that method — and only if it is configured.
 */
export function getProviderForMethod(method: PaymentMethod): PaymentProvider | null {
  const live = process.env.NEXT_PUBLIC_PAYMENTS_MODE === "live";
  const candidates = live ? providers.filter((p) => !p.isDemo) : [mockProvider];
  const provider = candidates.find((p) => p.supportedMethods.includes(method));
  return provider && provider.isConfigured() ? provider : null;
}
