"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Admin actions. requireAdmin() checks here, AND each database function
 * checks is_admin() again — so even a direct API call by a non-admin fails.
 */
export async function adminSetCampaignStatus(campaignId: string, status: "suspended" | "active" | "paused", note?: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_campaign_status", { p_campaign_id: campaignId, p_status: status, p_note: note ?? null });
  revalidatePath("/admin", "layout");
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function adminSetVerification(campaignId: string, status: "unverified" | "pending" | "verified" | "rejected") {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_verification", { p_campaign_id: campaignId, p_status: status });
  revalidatePath("/admin", "layout");
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function adminUpdateReport(reportId: string, status: "open" | "reviewing" | "resolved" | "dismissed") {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_report", { p_report_id: reportId, p_status: status });
  revalidatePath("/admin", "layout");
  return error ? { ok: false, error: error.message } : { ok: true };
}
