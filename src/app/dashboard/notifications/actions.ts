"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** RLS + a column grant mean users can only flip is_read on their own rows. */
export async function markNotificationsRead(ids?: string[]) {
  const user = await requireUser();
  const supabase = await createClient();
  let query = supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false);
  if (ids?.length) query = query.in("id", ids);
  await query;
  revalidatePath("/dashboard", "layout");
}
