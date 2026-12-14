import { z } from "zod";
import { site } from "@/config/site";

/** Rwandan mobile numbers: 07X XXX XXXX or +2507X XXX XXXX. */
export const RWANDA_PHONE = /^(?:\+?250|0)?7[2389]\d{7}$/;

export function normalizeRwandaPhone(input: string): string {
  const digits = input.replace(/[\s-]/g, "");
  const match = digits.match(/^(?:\+?250|0)?(7[2389]\d{7})$/);
  return match ? `+250${match[1]}` : digits;
}

export const checkoutSchema = z
  .object({
    slug: z.string().trim().min(3).max(80),
    campaign_item_id: z.uuid().nullable(),
    amount: z.coerce
      .number({ error: "Enter an amount" })
      .int("Use whole francs")
      .min(site.contribution.min, `The minimum is RWF ${site.contribution.min}`)
      .max(site.contribution.max, "That is above the maximum for one contribution"),
    contributor_name: z.string().trim().min(2, "Enter your name").max(80),
    contributor_email: z
      .string()
      .trim()
      .max(254)
      .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email")
      .optional()
      .transform((v) => v || null),
    contributor_phone: z.string().trim().max(20).optional().transform((v) => v || null),
    message: z.string().trim().max(500, "Keep your message under 500 characters").optional().transform((v) => v || null),
    is_anonymous: z.boolean(),
    payment_method: z.enum(["mtn_momo", "airtel_money", "card"]),
    /** Generated once per checkout in the browser; makes retries safe. */
    idempotency_key: z.string().min(16).max(100),
    /** DEMO MODE ONLY: which outcome the mock provider should simulate. */
    demo_outcome: z.enum(["successful", "failed", "pending"]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.payment_method !== "card") {
      if (!data.contributor_phone || !RWANDA_PHONE.test(data.contributor_phone.replace(/[\s-]/g, ""))) {
        ctx.addIssue({ code: "custom", path: ["contributor_phone"], message: "Enter a Rwandan mobile number, e.g. 078 123 4567" });
      }
    }
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;
