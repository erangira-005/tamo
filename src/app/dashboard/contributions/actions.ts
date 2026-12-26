"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * The organizer confirms (or rejects) a payment a guest sent them directly.
 * The database function checks that this user owns the campaign and that the
 * payment is a pending direct one; it can't be changed afterwards.
 */
export async function confirmDirectPayment(contributionId: string, received: boolean) {
  await requireUser();
  if (!z.uuid().safeParse(contributionId).success) return { ok: false, error: "Invalid contribution" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("confirm_direct_contribution", { p_contribution_id: contributionId, p_received: received });
  if (error) return { ok: false, error: /organizer/i.test(error.message) ? "Only the organizer can confirm this payment." : "Could not update this payment." };
  revalidatePath("/dashboard", "layout");
  return { ok: true, status: (data as { status: string }).status };
}

export async function setThanked(contributionId: string, thanked: boolean) {
  await requireUser();
  if (!z.uuid().safeParse(contributionId).success) return { ok: false };
  const supabase = await createClient();
  const { error } = thanked
    ? await supabase.from("contribution_thanks").insert({ contribution_id: contributionId })
    : await supabase.from("contribution_thanks").delete().eq("contribution_id", contributionId);
  revalidatePath("/dashboard/thank-yous");
  return { ok: !error || /duplicate/i.test(error.message) };
}
