"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { trackCampaignEvent } from "@/lib/data/public";

const reportSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/),
  reason: z.enum(["fraud", "misleading", "inappropriate", "impersonation", "other"]),
  description: z.string().trim().max(2000).optional(),
  contact: z.string().trim().max(254).optional(),
});

export async function reportCampaign(input: z.input<typeof reportSchema>): Promise<{ ok: boolean; message: string }> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please choose a reason." };

  const ip = clientIp(await headers());
  if (!rateLimit(`report:${ip}`, 5, 60 * 60 * 1000).ok) {
    return { ok: false, message: "Too many reports. Please try again later." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("report_campaign", {
    p_slug: parsed.data.slug,
    p_reason: parsed.data.reason,
    p_description: parsed.data.description ?? "",
    p_contact: parsed.data.contact ?? "",
  });
  if (error) return { ok: false, message: "Could not send the report. Please try again." };
  return { ok: true, message: "Thank you. Our team will review this campaign." };
}

/** Count a share (WhatsApp, copy link, share sheet). Limited per visitor to stop inflation. */
export async function recordShare(slug: string) {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return;
  const ip = clientIp(await headers());
  if (!rateLimit(`share:${ip}:${slug}`, 5, 60 * 60 * 1000).ok) return;
  await trackCampaignEvent(slug, "share");
}
