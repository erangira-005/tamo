import type { Metadata } from "next";
import Link from "next/link";
import { Activity, HandCoins, Megaphone, Plus, Sparkles, Users, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDashboardOverview } from "@/lib/data/dashboard";
import { formatMoney } from "@/lib/utils/money";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/dashboard/page-header";
import { ConfirmPayments } from "@/components/dashboard/confirm-payments";
import { StatCard } from "@/components/dashboard/stat-card";
import { DashboardCampaignCard } from "@/components/dashboard/dashboard-campaign-card";
import { PaymentStatusBadge } from "@/components/campaigns/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, Td, Th } from "@/components/ui/table";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardOverviewPage({ searchParams }: { searchParams: Promise<{ welcome?: string; error?: string; password?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  const { campaigns, summary, activeCampaigns, recent, all: recentAll } = await getDashboardOverview(user.id);
  const firstName = user.profile.full_name?.split(" ")[0] ?? "there";
  const currency = campaigns[0]?.currency ?? "RWF";

  return (
    <>
      <PageHeader
        title={params.welcome ? `Welcome to Impano, ${firstName}!` : `Hello, ${firstName}`}
        description="Here's how your campaigns are doing."
        actions={<Button asChild><Link href="/dashboard/campaigns/new"><Plus /> New campaign</Link></Button>}
      />
      {params.error === "admin_only" && <p className="mb-6 rounded-md bg-warning/10 px-4 py-3 text-sm text-warning">That area is for administrators only.</p>}
      {params.password === "updated" && <p className="mb-6 rounded-md bg-success/10 px-4 py-3 text-sm text-success">Your password has been updated.</p>}

      <ConfirmPayments rows={recentAll} />
      {campaigns.length === 0 ? (
        <EmptyState icon={Sparkles} title="Create your first campaign"
          description="Set up a wedding budget, a birthday wishlist or a personal goal, then share the link with your people."
          action={<Button asChild size="lg"><Link href="/dashboard/campaigns/new"><Plus /> Create a campaign</Link></Button>} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard highlight label="Total raised" value={formatMoney(summary.totalRaised, currency)} hint="Confirmed payments only" icon={Wallet} />
            <StatCard label="Active campaigns" value={String(activeCampaigns)} hint={`${campaigns.length} in total`} icon={Megaphone} />
            <StatCard label="Contributions" value={String(summary.successfulCount)} hint={summary.pendingCount ? `${summary.pendingCount} pending` : "All confirmed"} icon={HandCoins} />
            <StatCard label="Contributors" value={String(summary.contributorCount)} hint="Unique people" icon={Users} />
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="size-5 text-primary" /> Recent activity</CardTitle>
              <Button asChild size="sm" variant="ghost"><Link href="/dashboard/contributions">View all</Link></Button>
            </CardHeader>
            <CardContent className="px-0 sm:px-0">
              {recent.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-muted">No contributions yet. Share your campaign link to get started.</p>
              ) : (
                <Table>
                  <thead><tr><Th>Contributor</Th><Th>Campaign</Th><Th className="text-right">Amount</Th><Th>Date</Th><Th>Status</Th></tr></thead>
                  <tbody>
                    {recent.map((c) => (
                      <tr key={c.id}>
                        <Td className="font-semibold whitespace-nowrap">{c.is_anonymous ? <>Anonymous <span className="font-normal text-muted">({c.contributor_name})</span></> : c.contributor_name}</Td>
                        <Td className="max-w-48 truncate text-muted">{c.campaign_title}</Td>
                        <Td className="figure text-right font-bold whitespace-nowrap">{formatMoney(c.amount, c.currency)}</Td>
                        <Td className="whitespace-nowrap text-muted">{formatDateTime(c.created_at)}</Td>
                        <Td><div className="flex gap-1"><PaymentStatusBadge status={c.status} />{c.is_demo && <Badge tone="demo">Demo</Badge>}</div></Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardContent>
          </Card>

          <h2 className="mt-10 mb-4 text-xl font-bold">Campaign performance</h2>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {campaigns.slice(0, 6).map((c) => <DashboardCampaignCard key={c.id} campaign={c} />)}
          </div>
        </>
      )}
    </>
  );
}
