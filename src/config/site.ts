/**
 * App-wide settings that are not branding.
 */
/**
 * The app's public address, used for share links and email links.
 * Order: NEXT_PUBLIC_SITE_URL if set (and valid) → the Vercel production
 * domain Vercel provides automatically → localhost for development.
 */
function resolveSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`,
    process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
  ];
  for (const candidate of candidates) {
    const value = candidate?.trim().replace(/\/$/, "");
    if (!value) continue;
    try {
      return new URL(value).origin;
    } catch {
      // ignore invalid values and try the next one
    }
  }
  return "http://localhost:3000";
}

export const site = {
  url: resolveSiteUrl(),
  defaultCurrency: "RWF",
  /** Dates and times are shown in this time zone. */
  timeZone: "Africa/Kigali",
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
