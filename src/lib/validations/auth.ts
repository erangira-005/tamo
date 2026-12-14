import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));
const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your name").max(120),
    email,
    password,
    confirm_password: z.string(),
    accept_terms: z.literal(true, { error: "Please accept the terms to continue" }),
  })
  .refine((d) => d.password === d.confirm_password, { path: ["confirm_password"], message: "Passwords do not match" });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirm_password: z.string() })
  .refine((d) => d.password === d.confirm_password, { path: ["confirm_password"], message: "Passwords do not match" });

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(120),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((v) => v === "" || /^\+?[\d\s-]{9,15}$/.test(v), "Enter a valid phone number")
    .optional()
    .transform((v) => v || null),
  avatar_url: z.string().trim().max(1000).optional().transform((v) => v || null),
  preferred_language: z.enum(["en", "rw", "fr"]),
  notify_on_contribution: z.boolean(),
  notify_by_email: z.boolean(),
});

/** Only allow redirects to our own pages after login (no open redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
