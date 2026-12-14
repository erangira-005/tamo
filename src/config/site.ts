/**
 * App-wide settings that are not branding.
 */
export const site = {
  /** Public URL of the deployed app, used to build share links. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  defaultCurrency: "RWF",
  defaultLocale: "en",
  /**
   * "demo" = only the mock provider exists; no real money can move.
   * Do not change this until a real provider is integrated and approved
   * (see docs/PAYMENT_INTEGRATION.md).
   */
  paymentsMode: (process.env.NEXT_PUBLIC_PAYMENTS_MODE === "live" ? "live" : "demo") as "demo" | "live",
  contribution: {
    min: 100,
    max: 50_000_000, // must match start_contribution() in the database
    suggestedAmounts: [5_000, 10_000, 20_000, 50_000],
  },
} as const;

export const isDemoPayments = site.paymentsMode === "demo";
