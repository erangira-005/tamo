import { NextResponse } from "next/server";
import { getProviderByName } from "@/lib/payments/registry";
import { handleWebhook } from "@/lib/payments/service";
import { supabasePaymentStore } from "@/lib/payments/supabase-store";

/**
 * POST /api/payments/webhook/<provider>
 *
 * Where payment providers send results. Each provider adapter authenticates
 * its own webhooks (signature + timestamp). Unverified requests get 401 and
 * change nothing. Duplicate deliveries are ignored by the database.
 *
 * The raw body is read as text because signatures are computed over the
 * exact bytes the provider sent.
 */
export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: providerName } = await params;
  const provider = getProviderByName(providerName);
  if (!provider || !provider.isConfigured()) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  }

  const rawBody = await request.text();
  if (rawBody.length > 64_000) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  try {
    const result = await handleWebhook(provider, rawBody, request.headers, supabasePaymentStore);
    if (!result.ok) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
    return NextResponse.json({ received: true, outcome: result.outcome });
  } catch (error) {
    console.error("[webhook]", providerName, error);
    // 500 tells the provider to retry later; duplicates are safe.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
