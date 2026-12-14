import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types";

/**
 * Server-side auth helpers. Call these at the top of every protected page,
 * server action and route handler. Hiding links in the UI is NOT security.
 */

/** The signed-in user + profile, or null. Cached for one request. */
export const getCurrentUser = cache(async (): Promise<{ id: string; email: string; profile: Profile } | null> => {
  const supabase = await createClient();
  // getUser() asks Supabase Auth to validate the session (not just the cookie).
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).single();
  if (!profile) return null;
  return { id: data.user.id, email: data.user.email ?? profile.email ?? "", profile };
});

export async function requireUser(next = "/dashboard") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Admin check reads the role from the database on every request. */
export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (user.profile.role !== "admin") redirect("/dashboard?error=admin_only");
  return user;
}
