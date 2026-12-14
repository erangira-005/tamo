import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getMyCampaigns, getMyContributions } from "@/lib/data/dashboard";
import { PageHeader } from "@/components/dashboard/page-header";
import { ContributionsTable } from "./contributions-table";

export const metadata: Metadata = { title: "Contributions" };

export default async function ContributionsPage({ searchParams }: { searchParams: Promise<{ campaign?: string }> }) {
  const { campaign } = await searchParams;
  const user = await requireUser();
  const [contributions, campaigns] = await Promise.all([getMyContributions(), getMyCampaigns(user.id)]);
  return (
    <>
      <PageHeader title="Contributions" description="Every payment attempt across your campaigns. Only successful ones count towards your totals." />
      <ContributionsTable rows={contributions} campaigns={campaigns.map((c) => ({ id: c.id, title: c.title }))} initialCampaign={campaign ?? "all"} />
    </>
  );
}
