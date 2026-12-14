import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { CampaignWizard } from "@/components/dashboard/campaign-wizard";
import { PageHeader } from "@/components/dashboard/page-header";

export const metadata: Metadata = { title: "New campaign" };

export default async function NewCampaignPage() {
  const user = await requireUser("/dashboard/campaigns/new");
  return (
    <>
      <PageHeader title="Create a campaign" description="Five quick steps. You can save a draft at any point after adding your goals." />
      <CampaignWizard userId={user.id} />
    </>
  );
}
