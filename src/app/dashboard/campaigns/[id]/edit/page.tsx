import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMyCampaign } from "@/lib/data/dashboard";
import { CampaignWizard, type WizardValues } from "@/components/dashboard/campaign-wizard";
import { PageHeader } from "@/components/dashboard/page-header";
import type { CampaignType, Visibility } from "@/types";

export const metadata: Metadata = { title: "Edit campaign" };

/** ISO timestamp -> value for <input type="datetime-local"> in Kigali time. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 2 * 60 * 60 * 1000); // CAT = UTC+2, no DST
  return d.toISOString().slice(0, 16);
}

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const data = await getMyCampaign(user.id, id);
  if (!data) notFound();
  const { campaign, items } = data;

  const initial: WizardValues = {
    campaign_type: campaign.campaign_type as CampaignType,
    title: campaign.title,
    description: campaign.description ?? "",
    event_category: campaign.event_category ?? "",
    cover_image_url: campaign.cover_image_url,
    event_date: campaign.event_date ?? "",
    location: campaign.location ?? "",
    target: String(campaign.target_amount),
    items: items.filter((i) => i.status !== "archived").map((i) => ({
      key: i.id, id: i.id, title: i.title, description: i.description ?? "", target: String(i.target_amount),
      image_url: i.image_url, external_product_url: i.external_product_url ?? "", raised: i.raised_amount,
    })),
    visibility: campaign.visibility as Visibility,
    show_contributor_names: campaign.show_contributor_names,
    show_contribution_amounts: campaign.show_contribution_amounts,
    thank_you_message: campaign.thank_you_message ?? "",
    deadline: toLocalInput(campaign.deadline),
    payout_method: (campaign.payout_method as "mtn_momo" | "airtel_money" | null) ?? "mtn_momo",
    payout_number: campaign.payout_number ? campaign.payout_number.replace(/^\+250/, "0") : "",
    payout_name: campaign.payout_name ?? "",
  };

  return (
    <>
      <PageHeader title="Edit campaign" description={campaign.title} />
      <CampaignWizard userId={user.id} initial={initial} campaignId={campaign.id} isPublished={campaign.status !== "draft"} />
    </>
  );
}
