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

export type PaymentsMode = "demo" | "direct" | "live";
function parsePaymentsMode(value: string | undefined): PaymentsMode {
  return value === "live" || value === "direct" ? value : "demo";
}

export const site = {
  url: resolveSiteUrl(),
  defaultCurrency: "RWF",
  /** The example list the homepage's "See an example" button opens (from supabase/seed.sql). */
  exampleListSlug: "keza-25th-birthday",
  /** Dates and times are shown in this time zone. */
  timeZone: "Africa/Kigali",
  defaultLocale: "en",
  /**
   * How contributions are paid (NEXT_PUBLIC_PAYMENTS_MODE):
   *  - "demo"   simulated payments only; no real money moves. Demo campaigns are shown.
   *  - "direct" BETA: guests send mobile money straight to the organizer's own
   *             number, and the organizer confirms receipt. Impano never holds money.
   *  - "live"   a licensed payment provider collects payments (not built yet,
   *             see docs/PAYMENT_INTEGRATION.md).
   */
  paymentsMode: parsePaymentsMode(process.env.NEXT_PUBLIC_PAYMENTS_MODE),
  contribution: {
    min: 100,
    max: 50_000_000, // must match start_contribution() in the database
    suggestedAmounts: [5_000, 10_000, 20_000, 50_000],
  },
} as const;

export const isDemoPayments = site.paymentsMode === "demo";
export const isDirectPayments = site.paymentsMode === "direct";
/**
 * Phone sign-in (one-time code by SMS). Turn on with NEXT_PUBLIC_PHONE_SIGNIN=true
 * once Supabase's Phone provider and "Send SMS" hook are set up (see .env.example).
 */
export const phoneSignInEnabled = process.env.NEXT_PUBLIC_PHONE_SIGNIN === "true";
