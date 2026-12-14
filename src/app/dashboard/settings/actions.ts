"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors } from "@/lib/validations/campaign";
import { profileSchema, resetPasswordSchema } from "@/lib/validations/auth";
import { z } from "zod";

export type SettingsResult = { ok: boolean; message?: string; fieldErrors?: Record<string, string> };

export async function updateProfile(input: z.input<typeof profileSchema>): Promise<SettingsResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error), message: "Please fix the highlighted fields." };
  const supabase = await createClient();
  // Only these columns are updatable (database column grants). `role` is not.
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", user.id);
  if (error) return { ok: false, message: "Could not save your profile." };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Profile saved" };
}

export async function changePassword(input: { password: string; confirm_password: string }): Promise<SettingsResult> {
  await requireUser();
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, message: /reauth|recent/i.test(error.message) ? "For security, sign out and sign in again before changing your password." : "Could not change your password." };
  return { ok: true, message: "Password updated" };
}
