import { NextResponse } from "next/server";
import { getProviderByName } from "@/lib/payments/registry";
import { refreshPaymentStatus } from "@/lib/payments/service";
import { supabasePaymentStore } from "@/lib/payments/supabase-store";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/**
 * GET /api/payments/status?ref=TM-…
 * Used by the pending page. Asks the provider (server-to-server) for the
 * latest status and returns what the database now says.
 */
export async function GET(request: Request) {
  const ip = clientIp(request.headers);
  if (!rateLimit(`status:${ip}`, 30, 60_000).ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const reference = new URL(request.url).searchParams.get("ref") ?? "";
  if (!/^TM-[0-9A-Z]{6,20}$/.test(reference)) {
    return NextResponse.json({ error: "Invalid reference" }, { status: 400 });
  }
  try {
    const status = await refreshPaymentStatus(reference, { store: supabasePaymentStore, getProvider: getProviderByName });
    if (!status) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ status }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[payments/status]", error);
    return NextResponse.json({ error: "Could not check status" }, { status: 500 });
  }
}
