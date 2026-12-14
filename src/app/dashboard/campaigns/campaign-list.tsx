"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Megaphone, Search } from "lucide-react";
import type { CampaignWithProgress } from "@/lib/data/dashboard";
import { DashboardCampaignCard } from "@/components/dashboard/dashboard-campaign-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { campaignTypes, statusLabels } from "@/lib/campaign-labels";

export function CampaignList({ campaigns }: { campaigns: CampaignWithProgress[] }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");

  const filtered = useMemo(() => campaigns.filter((c) =>
    (type === "all" || c.campaign_type === type) &&
    (status === "all" || c.status === status) &&
    (!query || c.title.toLowerCase().includes(query.toLowerCase()))), [campaigns, query, type, status]);

  if (campaigns.length === 0) {
    return <EmptyState icon={Megaphone} title="No campaigns yet" description="Your campaigns will appear here."
      action={<Button asChild><Link href="/dashboard/campaigns/new">Create a campaign</Link></Button>} />;
  }

  return (
    <>
      <div className="mb-6 grid gap-3 sm:grid-cols-[1fr_180px_180px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="campaign-search" className="sr-only">Search campaigns</label>
          <Input id="campaign-search" placeholder="Search campaigns" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
        </div>
        <NativeSelect aria-label="Filter by type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All types</option>
          {Object.entries(campaignTypes).map(([v, t]) => <option key={v} value={v}>{t.plural}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          {Object.entries(statusLabels).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
        </NativeSelect>
      </div>
      {filtered.length === 0 ? (
        <EmptyState icon={Search} title="No matching campaigns" description="Try a different search or filter." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => <DashboardCampaignCard key={c.id} campaign={c} />)}
        </div>
      )}
    </>
  );
}
