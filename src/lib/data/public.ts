import "server-only";
import { site } from "@/config/site";
import { createClient } from "@/lib/supabase/server";
import type { CampaignSummary, CampaignType, PublicCampaign, Receipt } from "@/types";

/**
 * Public data access. These call SECURITY DEFINER database functions that
 * return only safe fields (never contributor emails or phone numbers) and
 * apply visibility + privacy rules inside the database.
 */

export async function getPublicCampaign(slug: string): Promise<PublicCampaign | null> {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_campaign", { p_slug: slug });
  if (error) throw new Error(error.message);
  return (data as unknown as PublicCampaign) ?? null;
}

export async function listPublicCampaigns(
  options: { type?: CampaignType | null; search?: string | null; limit?: number; atLeast?: number } = {},
) {
  const supabase = await createClient();
  const fetchLists = async (includeDemo: boolean) => {
    const { data, error } = await supabase.rpc("list_public_campaigns", {
      p_type: options.type ?? null,
      p_search: options.search?.slice(0, 80) ?? null,
      p_limit: options.limit ?? 24,
      p_include_demo: includeDemo,
    });
    if (error) throw new Error(error.message);
    return (data as unknown as CampaignSummary[]) ?? [];
  };
  // Example lists normally appear only while payments are simulated.
  const demoMode = site.paymentsMode === "demo";
  const lists = await fetchLists(demoMode);
  // While there are only a few real lists, top up with clearly labelled examples
  // (they can't receive real money: the page, checkout and API all refuse it).
  const wanted = options.atLeast ?? 0;
  if (demoMode || lists.length >= wanted) return lists;
  const examples = (await fetchLists(true)).filter((c) => c.is_demo);
  return [...lists, ...examples.slice(0, wanted - lists.length)];
}

export async function getReceipt(reference: string): Promise<Receipt | null> {
  if (!/^TM-[0-9A-Z]{6,20}$/.test(reference)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_receipt", { p_reference: reference });
  return (data as unknown as Receipt) ?? null;
}

export interface CampaignPayout {
  method: "mtn_momo" | "airtel_money";
  number: string;
  name: string;
  /** The organizer proved this number is theirs with an SMS code. */
  verified?: boolean;
}

/** Where guests send money in direct mode (null if the organizer hasn't set it). */
export async function getCampaignPayout(slug: string): Promise<CampaignPayout | null> {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_campaign_payout", { p_slug: slug });
  const payout = data as unknown as CampaignPayout | null;
  return payout?.number ? payout : null;
}

/** Count a page view or share (best effort; never blocks the page). */
export async function trackCampaignEvent(slug: string, kind: "view" | "share") {
  try {
    const supabase = await createClient();
    await supabase.rpc("track_campaign_event", { p_slug: slug, p_kind: kind });
  } catch {
    /* stats must never break a page */
  }
}
