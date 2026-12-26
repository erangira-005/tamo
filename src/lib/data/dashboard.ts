import "server-only";
import { createClient } from "@/lib/supabase/server";
import { summarizeContributions } from "@/lib/utils/progress";
import type { Campaign, CampaignItem, PaymentStatus } from "@/types";

/**
 * Organizer data. Every query runs as the signed-in user, so Row Level
 * Security guarantees they only ever get THEIR campaigns and contributions —
 * even if this code had a bug in its filters.
 */

export type CampaignWithProgress = Campaign & { raised_amount: number; successful_count: number; pending_count: number };

export async function getMyCampaigns(userId: string): Promise<CampaignWithProgress[]> {
  const supabase = await createClient();
  const [{ data: campaigns, error }, { data: progress }] = await Promise.all([
    supabase.from("campaigns").select("*").eq("owner_id", userId).order("created_at", { ascending: false }),
    supabase.from("campaign_progress").select("*"),
  ]);
  if (error) throw new Error(error.message);
  const byId = new Map((progress ?? []).map((p) => [p.campaign_id, p]));
  return (campaigns ?? []).map((c) => {
    const p = byId.get(c.id);
    return { ...c, raised_amount: Number(p?.raised_amount ?? 0), successful_count: Number(p?.successful_count ?? 0), pending_count: Number(p?.pending_count ?? 0) };
  });
}

export async function getMyCampaign(userId: string, campaignId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(campaignId)) return null;
  const supabase = await createClient();
  const { data: campaign } = await supabase.from("campaigns").select("*").eq("id", campaignId).eq("owner_id", userId).maybeSingle();
  if (!campaign) return null;
  const [{ data: items }, { data: itemProgress }, { data: progress }] = await Promise.all([
    supabase.from("campaign_items").select("*").eq("campaign_id", campaignId).order("display_order"),
    supabase.from("campaign_item_progress").select("*").eq("campaign_id", campaignId),
    supabase.from("campaign_progress").select("*").eq("campaign_id", campaignId).maybeSingle(),
  ]);
  const raisedByItem = new Map((itemProgress ?? []).map((p) => [p.campaign_item_id, { raised: Number(p.raised_amount ?? 0), count: Number(p.successful_count ?? 0) }]));
  return {
    campaign,
    items: (items ?? []).map((i: CampaignItem) => ({ ...i, raised_amount: raisedByItem.get(i.id)?.raised ?? 0, successful_count: raisedByItem.get(i.id)?.count ?? 0 })),
    raised: Number(progress?.raised_amount ?? 0),
    successfulCount: Number(progress?.successful_count ?? 0),
    pendingCount: Number(progress?.pending_count ?? 0),
  };
}

export interface ContributionRow {
  id: string;
  campaign_id: string;
  campaign_title: string;
  campaign_currency: string;
  item_title: string | null;
  contributor_name: string;
  is_anonymous: boolean;
  amount: number;
  currency: string;
  message: string | null;
  status: PaymentStatus;
  is_demo: boolean;
  created_at: string;
  confirmed_at: string | null;
  reference: string | null;
  payment_method: string | null;
  failure_reason: string | null;
  /** Paid straight to the organizer (beta mode); the organizer confirms it. */
  is_direct: boolean;
  /** Only for direct payments: the number the guest says they sent from, to match it. */
  sender_phone: string | null;
  thanked_at: string | null;
}

export async function getMyContributions(limit = 1000): Promise<ContributionRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contributions")
    // Contributor email is deliberately NOT selected (it was given for the
    // receipt). The phone is only shown for direct payments, where the guest
    // was told the organizer will see it to match the payment.
    .select("id, campaign_id, contributor_name, contributor_phone, is_anonymous, amount, currency, message, status, is_demo, created_at, confirmed_at, campaigns(title, currency), campaign_items(title), transactions(provider_reference, provider_name, payment_method, failure_reason), contribution_thanks(thanked_at)")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => {
    const tx = Array.isArray(row.transactions) ? row.transactions[0] : row.transactions;
    return {
      id: row.id,
      campaign_id: row.campaign_id,
      campaign_title: row.campaigns?.title ?? "",
      campaign_currency: row.campaigns?.currency ?? "RWF",
      item_title: row.campaign_items?.title ?? null,
      contributor_name: row.contributor_name,
      is_anonymous: row.is_anonymous,
      amount: Number(row.amount),
      currency: row.currency,
      message: row.message,
      status: row.status as PaymentStatus,
      is_demo: row.is_demo,
      created_at: row.created_at,
      confirmed_at: row.confirmed_at,
      reference: tx?.provider_reference ?? null,
      payment_method: tx?.payment_method ?? null,
      failure_reason: tx?.failure_reason ?? null,
      is_direct: tx?.provider_name === "direct",
      sender_phone: tx?.provider_name === "direct" ? row.contributor_phone : null,
      thanked_at: (Array.isArray(row.contribution_thanks) ? row.contribution_thanks[0] : row.contribution_thanks)?.thanked_at ?? null,
    };
  });
}

export async function getDashboardOverview(userId: string) {
  const [campaigns, contributions] = await Promise.all([getMyCampaigns(userId), getMyContributions(2000)]);
  // All money figures come from successful contribution records only.
  const summary = summarizeContributions(contributions);
  return {
    campaigns,
    summary,
    activeCampaigns: campaigns.filter((c) => c.status === "active").length,
    recent: contributions.slice(0, 8),
    all: contributions,
  };
}

export async function getUnreadNotificationCount(userId: string) {
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_read", false);
  return count ?? 0;
}

export async function getCampaignStats(campaignId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("campaign_daily_stats").select("views, shares").eq("campaign_id", campaignId);
  return (data ?? []).reduce((t, d) => ({ views: t.views + d.views, shares: t.shares + d.shares }), { views: 0, shares: 0 });
}
