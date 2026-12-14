import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getMyCampaigns } from "@/lib/data/dashboard";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { CampaignList } from "./campaign-list";

export const metadata: Metadata = { title: "My campaigns" };

export default async function MyCampaignsPage() {
  const user = await requireUser();
  const campaigns = await getMyCampaigns(user.id);
  return (
    <>
      <PageHeader title="My campaigns" description="Create, edit, publish and share your campaigns."
        actions={<Button asChild><Link href="/dashboard/campaigns/new"><Plus /> New campaign</Link></Button>} />
      <CampaignList campaigns={campaigns} />
    </>
  );
}
