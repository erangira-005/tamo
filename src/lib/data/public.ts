import "server-only";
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

export async function listPublicCampaigns(options: { type?: CampaignType | null; search?: string | null; limit?: number } = {}) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_public_campaigns", {
    p_type: options.type ?? null,
    p_search: options.search?.slice(0, 80) ?? null,
    p_limit: options.limit ?? 24,
  });
  if (error) throw new Error(error.message);
  return (data as unknown as CampaignSummary[]) ?? [];
}

export async function getReceipt(reference: string): Promise<Receipt | null> {
  if (!/^TM-[0-9A-Z]{6,20}$/.test(reference)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_receipt", { p_reference: reference });
  return (data as unknown as Receipt) ?? null;
}
