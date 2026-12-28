import { after, NextResponse } from "next/server";
import { checkoutSchema } from "@/lib/validations/checkout";
import { getCampaignPayout, getPublicCampaign } from "@/lib/data/public";
import { getProviderForMethod } from "@/lib/payments/registry";
import { CheckoutError, startCheckout } from "@/lib/payments/service";
import { supabasePaymentStore } from "@/lib/payments/supabase-store";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { alertNewGift } from "@/lib/notify/alerts";

/**
 * POST /api/checkout
 * Validates the contribution ON THE SERVER, creates the pending records and
 * starts the payment. Responds with the status the DATABASE holds — never a
 * status supplied by the browser.
 */
export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  const limit = rateLimit(`checkout:${ip}`, 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many attempts. Please wait a minute and try again." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid details" }, { status: 400 });
  }

  const provider = getProviderForMethod(parsed.data.payment_method);
  // Example (seeded) lists must never receive real money.
  if (!provider?.isDemo) {
    const campaign = await getPublicCampaign(parsed.data.slug);
    if (campaign?.is_demo) {
      return NextResponse.json({ error: "This is an example list, so it can't receive contributions." }, { status: 400 });
    }
  }
  if (provider?.name === "direct" && !(await getCampaignPayout(parsed.data.slug))) {
    return NextResponse.json({ error: "The organizer hasn't added where to send contributions yet." }, { status: 400 });
  }

  try {
    const result = await startCheckout(parsed.data, { store: supabasePaymentStore, provider });
    // Direct payments: tell the organizer to check their MoMo and confirm.
    // Runs after the response, so the guest never waits for the SMS.
    if (provider?.name === "direct") after(() => alertNewGift(result.reference));
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.httpStatus });
    }
    console.error("[checkout] unexpected error", error);
    return NextResponse.json({ error: "We could not start this payment. Please try again." }, { status: 500 });
  }
}
