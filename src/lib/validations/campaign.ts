import { z } from "zod";
import { normalizeRwandaPhone } from "./checkout";

/**
 * Validation rules for campaigns. The SAME schema runs in the browser (for
 * instant feedback in the wizard) and on the server (the real check —
 * never trust the browser). The database has matching CHECK constraints
 * as a final safety net.
 */

const money = z.coerce
  .number({ error: "Enter an amount" })
  .int("Use whole francs")
  .positive("Must be more than 0")
  .max(1_000_000_000_000, "That amount is too large");

const optionalUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || /^https?:\/\//i.test(v) || v.startsWith("/"), "Must be a web link")
  .optional()
  .transform((v) => (v ? v : null));

export const campaignItemSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2, "Give it a name").max(120),
  description: z.string().trim().max(1000).optional().transform((v) => v || null),
  target_amount: money,
  image_url: optionalUrl,
  external_product_url: z
    .string()
    .trim()
    .max(1000)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Must start with http:// or https://")
    .optional()
    .transform((v) => v || null),
});

export type CampaignItemInput = z.input<typeof campaignItemSchema>;

export const campaignTypeSchema = z.enum(["event", "wishlist", "personal_goal"]);

export const campaignBasicsSchema = z.object({
  campaign_type: campaignTypeSchema,
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120, "Keep the title under 120 characters"),
  description: z.string().trim().min(20, "Tell people a little more (at least 20 characters)").max(5000),
  event_category: z.string().trim().max(40).optional().transform((v) => v || null),
  cover_image_url: optionalUrl,
  event_date: z
    .string()
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Enter a valid date"),
  location: z.string().trim().max(160).optional().transform((v) => v || null),
});

export const campaignSettingsSchema = z.object({
  visibility: z.enum(["public", "unlisted", "private"]),
  show_contributor_names: z.boolean(),
  show_contribution_amounts: z.boolean(),
  thank_you_message: z.string().trim().max(500).optional().transform((v) => v || null),
  deadline: z
    .string()
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || Date.parse(v) > Date.now(), "The deadline must be in the future"),
  // Direct (beta) payments: where guests send money. Shown to guests at checkout.
  payout_method: z.enum(["mtn_momo", "airtel_money"]).optional().nullable(),
  payout_number: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? normalizeRwandaPhone(v) : null))
    .refine((v) => !v || /^\+2507[2389]\d{7}$/.test(v), "Enter a Rwandan mobile number, e.g. 078 123 4567"),
  payout_name: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || v.length >= 2, "Enter the name registered on this number"),
});

/** Payout details are complete when all three are filled in. */
export function hasPayoutDetails(d: { payout_method?: string | null; payout_number?: string | null; payout_name?: string | null }) {
  return Boolean(d.payout_method && d.payout_number && d.payout_name);
}

/** Everything the wizard submits. */
export const campaignFormSchema = campaignBasicsSchema
  .extend(campaignSettingsSchema.shape)
  .extend({
    target_amount: money.optional(),
    items: z.array(campaignItemSchema).max(30, "Up to 30 items"),
    publish: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.campaign_type === "personal_goal") {
      if (!data.target_amount) {
        ctx.addIssue({ code: "custom", path: ["target_amount"], message: "Set a target amount" });
      }
      if (data.items.length > 0) {
        ctx.addIssue({ code: "custom", path: ["items"], message: "Personal goals don't have items" });
      }
    }
    if (data.campaign_type === "wishlist" && data.items.length === 0) {
      ctx.addIssue({ code: "custom", path: ["items"], message: "Add at least one wishlist item" });
    }
    if (data.campaign_type === "event" && data.items.length === 0 && !data.target_amount) {
      ctx.addIssue({ code: "custom", path: ["target_amount"], message: "Set a target or add budget categories" });
    }
  });

export type CampaignFormInput = z.input<typeof campaignFormSchema>;
export type CampaignFormData = z.output<typeof campaignFormSchema>;

/**
 * The overall target:
 *  - wishlists: always the sum of the items
 *  - events: the sum of categories when there are any (keeps it consistent)
 *  - personal goals: the number entered
 */
export function computeCampaignTarget(data: Pick<CampaignFormData, "campaign_type" | "target_amount" | "items">): number {
  const itemsTotal = data.items.reduce((sum, item) => sum + item.target_amount, 0);
  if (data.campaign_type === "wishlist") return itemsTotal;
  if (data.campaign_type === "event" && data.items.length > 0) return itemsTotal;
  return data.target_amount ?? 0;
}

/** Turn zod errors into { "field.path": "message" } for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
