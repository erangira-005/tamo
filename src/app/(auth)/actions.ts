"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { site } from "@/config/site";
import { createClient } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { fieldErrors } from "@/lib/validations/campaign";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, safeNextPath } from "@/lib/validations/auth";

/**
 * Authentication server actions. Supabase Auth handles password hashing,
 * sessions and email links — we never see or store raw passwords.
 */
export type AuthState = { error?: string; fieldErrors?: Record<string, string>; success?: string; values?: Record<string, string> };

async function limited(action: string) {
  const ip = clientIp(await headers());
  return !rateLimit(`auth:${action}:${ip}`, 10, 10 * 60 * 1000).ok;
}

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const values = { email: String(formData.get("email") ?? "") };
  if (await limited("login")) return { error: "Too many attempts. Please wait a few minutes.", values };
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const unconfirmed = /confirm/i.test(error.message);
    return { error: unconfirmed ? "Please confirm your email first — check your inbox for the link." : "Incorrect email or password.", values };
  }
  redirect(safeNextPath(String(formData.get("next") ?? "")));
}

export async function register(_: AuthState, formData: FormData): Promise<AuthState> {
  const values = { full_name: String(formData.get("full_name") ?? ""), email: String(formData.get("email") ?? "") };
  if (await limited("register")) return { error: "Too many attempts. Please wait a few minutes.", values };
  const parsed = registerSchema.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
    accept_terms: formData.get("accept_terms") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Only the name goes into metadata. The role is NEVER taken from here.
      data: { full_name: parsed.data.full_name },
      emailRedirectTo: `${site.url}/auth/confirm?next=/dashboard`,
    },
  });
  if (error) {
    return { error: /registered|exists/i.test(error.message) ? "An account with this email already exists. Try signing in." : error.message, values };
  }
  // If email confirmation is on, there is no session yet.
  if (!data.session) {
    return { success: `We sent a confirmation link to ${parsed.data.email}. Open it to activate your account.` };
  }
  redirect("/dashboard?welcome=1");
}

export async function requestPasswordReset(_: AuthState, formData: FormData): Promise<AuthState> {
  if (await limited("reset")) return { error: "Too many attempts. Please wait a few minutes." };
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${site.url}/auth/confirm?next=/reset-password` });
  // Same answer whether or not the account exists (don't reveal who has an account).
  return { success: "If an account exists for that email, a reset link is on its way." };
}

export async function updatePassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = resetPasswordSchema.safeParse({ password: formData.get("password"), confirm_password: formData.get("confirm_password") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "Your reset link has expired. Please request a new one." };
  redirect("/dashboard?password=updated");
}
