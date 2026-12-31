"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { uniqueSlug } from "@/lib/utils";
import { isDirectPayments } from "@/config/site";
import { smsConfigured } from "@/lib/notify/channels";
import { campaignFormSchema, computeCampaignTarget, fieldErrors, hasPayoutDetails, type CampaignFormInput } from "@/lib/validations/campaign";
import type { CampaignStatus } from "@/types";

/**
 * Campaign server actions. Each one:
 *  1. checks who is signed in (requireUser),
 *  2. validates input on the server (zod),
 *  3. writes with the user's own session, so the database's Row Level
 *     Security and guard triggers decide what is allowed.
 */

export type SaveResult = { ok: true; id: string; slug: string; status: CampaignStatus } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function saveCampaign(input: CampaignFormInput, campaignId?: string): Promise<SaveResult> {
  const user = await requireUser();
  const parsed = campaignFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }
  const data = parsed.data;
  const target = computeCampaignTarget(data);
  if (target <= 0) return { ok: false, error: "The campaign target must be more than 0.", fieldErrors: { target_amount: "Set a target" } };

  const itemType = data.campaign_type === "event" ? "expense_category" : "wishlist_item";
  const supabase = await createClient();

  const fields = {
    title: data.title,
    description: data.description,
    event_category: data.event_category,
    cover_image_url: data.cover_image_url,
    event_date: data.event_date,
    location: data.location,
    target_amount: target,
    visibility: data.visibility,
    show_contributor_names: data.show_contributor_names,
    show_contribution_amounts: data.show_contribution_amounts,
    thank_you_message: data.thank_you_message,
    deadline: data.deadline ? new Date(data.deadline).toISOString() : null,
    payout_method: data.payout_method ?? null,
    payout_number: data.payout_number,
    payout_name: data.payout_name,
  };

  // Beta (direct) payments: a campaign that accepts contributions needs to say where guests send money.
  if (isDirectPayments && data.publish && data.visibility !== "private" && !hasPayoutDetails(fields)) {
    return {
      ok: false,
      error: "Add the mobile money number guests should send contributions to.",
      fieldErrors: { payout_number: "Needed before you publish" },
    };
  }

  // Once SMS is set up, the number must be proven to belong to the organizer.
  if (isDirectPayments && data.publish && data.visibility !== "private" && smsConfigured()
      && !(await numberVerified(supabase, fields.payout_number))) {
    return {
      ok: false,
      error: "Confirm your mobile money number with the code we text you before publishing.",
      fieldErrors: { payout_number: "Confirm this number with the code we text you" },
    };
  }

  let id = campaignId;
  let slug: string;
  let status: CampaignStatus;

  if (!id) {
    const { data: created, error } = await supabase
      .from("campaigns")
      .insert({ ...fields, owner_id: user.id, campaign_type: data.campaign_type, slug: uniqueSlug(data.title), status: data.publish ? "active" : "draft" })
      .select("id, slug, status")
      .single();
    if (error || !created) return { ok: false, error: "Could not create the campaign. Please try again." };
    ({ id, slug } = created);
    status = created.status as CampaignStatus;
  } else {
    const { data: existing } = await supabase.from("campaigns").select("id, status, campaign_type").eq("id", id).eq("owner_id", user.id).maybeSingle();
    if (!existing) return { ok: false, error: "Campaign not found." };
    if (existing.campaign_type !== data.campaign_type) return { ok: false, error: "The campaign type can't be changed." };
    const nextStatus = data.publish && existing.status === "draft" ? "active" : (existing.status as CampaignStatus);
    const { data: updated, error } = await supabase.from("campaigns").update({ ...fields, status: nextStatus }).eq("id", id).select("id, slug, status").single();
    if (error || !updated) return { ok: false, error: friendlyDbError(error?.message) };
    slug = updated.slug;
    status = updated.status as CampaignStatus;
  }

  // Sync items: update existing, insert new, remove deleted.
  if (data.campaign_type !== "personal_goal") {
    const { data: currentItems } = await supabase.from("campaign_items").select("id").eq("campaign_id", id);
    const keepIds = new Set(data.items.filter((i) => i.id).map((i) => i.id));
    for (const old of currentItems ?? []) {
      if (!keepIds.has(old.id)) {
        const { error } = await supabase.from("campaign_items").delete().eq("id", old.id);
        // Items that already received money can't be deleted (financial
        // records must stay intact) — hide them instead.
        if (error) await supabase.from("campaign_items").update({ status: "archived" }).eq("id", old.id);
      }
    }
    for (const [index, item] of data.items.entries()) {
      const row = {
        title: item.title,
        description: item.description,
        target_amount: item.target_amount,
        image_url: item.image_url,
        external_product_url: item.external_product_url,
        display_order: index + 1,
      };
      const { error } = item.id
        ? await supabase.from("campaign_items").update(row).eq("id", item.id).eq("campaign_id", id)
        : await supabase.from("campaign_items").insert({ ...row, campaign_id: id, item_type: itemType });
      if (error) return { ok: false, error: friendlyDbError(error.message) };
    }
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath(`/campaign/${slug}`);
  return { ok: true, id: id!, slug, status };
}

const allowedTransitions: Record<string, CampaignStatus[]> = {
  draft: ["active", "archived"],
  active: ["paused", "completed", "archived"],
  paused: ["active", "completed", "archived"],
  completed: ["active", "archived"],
  archived: [],
  suspended: [],
};

export async function setCampaignStatus(campaignId: string, status: CampaignStatus): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: campaign } = await supabase
    .from("campaigns")
    .select("status, slug, visibility, payout_method, payout_number, payout_name")
    .eq("id", campaignId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!campaign) return { ok: false, error: "Campaign not found." };
  if (isDirectPayments && status === "active" && !hasPayoutDetails(campaign) && campaign.visibility !== "private") {
    return { ok: false, error: "Add where guests should send money (Edit → Settings) before publishing." };
  }
  if (isDirectPayments && status === "active" && campaign.visibility !== "private" && smsConfigured()
      && !(await numberVerified(supabase, campaign.payout_number))) {
    return { ok: false, error: "Confirm your mobile money number first (Edit → Settings → Text me a code)." };
  }
  if (!allowedTransitions[campaign.status]?.includes(status)) {
    return { ok: false, error: `A ${campaign.status} campaign can't be changed to ${status}.` };
  }
  const { error } = await supabase.from("campaigns").update({ status }).eq("id", campaignId);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  revalidatePath("/dashboard", "layout");
  revalidatePath(`/campaign/${campaign.slug}`);
  return { ok: true };
}

export async function deleteDraft(campaignId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("campaigns").delete().eq("id", campaignId).eq("owner_id", user.id).eq("status", "draft").select("id");
  if (error || !data?.length) return { ok: false, error: "Only drafts can be deleted. Archive the campaign instead." };
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

function friendlyDbError(message?: string) {
  if (!message) return "Something went wrong. Please try again.";
  if (/suspended/i.test(message)) return "This campaign is suspended. Contact support.";
  if (/no longer be edited/i.test(message)) return "This campaign can no longer be edited.";
  if (/link cannot change/i.test(message)) return "The campaign link can't change after publishing.";
  return "Something went wrong. Please try again.";
}

async function numberVerified(supabase: Awaited<ReturnType<typeof createClient>>, phone: string | null) {
  if (!phone) return false;
  const { data } = await supabase.rpc("payout_number_verified", { p_phone: phone });
  return Boolean(data);
}
