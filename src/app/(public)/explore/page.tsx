import type { Metadata } from "next";
import Link from "next/link";
import { Search, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { campaignTypes } from "@/lib/campaign-labels";
import { listPublicCampaigns } from "@/lib/data/public";
import { cn } from "@/lib/utils";
import type { CampaignType } from "@/types";

export const metadata: Metadata = { title: "Explore campaigns" };

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ type?: string; q?: string }> }) {
  const { type: rawType, q } = await searchParams;
  const type = rawType && rawType in campaignTypes ? (rawType as CampaignType) : null;
  const campaigns = await listPublicCampaigns({ type, search: q, limit: 48 });

  const tabs: { value: CampaignType | null; label: string }[] = [
    { value: null, label: "All" },
    ...(Object.keys(campaignTypes) as CampaignType[]).map((t) => ({ value: t, label: campaignTypes[t].plural })),
  ];
  const href = (t: CampaignType | null) => {
    const params = new URLSearchParams();
    if (t) params.set("type", t);
    if (q) params.set("q", q);
    const s = params.toString();
    return s ? `/explore?${s}` : "/explore";
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl font-extrabold text-primary-dark">Explore campaigns</h1>
      <p className="mt-2 text-muted">Public campaigns from organizers on Tamo. Unlisted and private campaigns never appear here.</p>

      <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" aria-label="Campaign type">
          {tabs.map((t) => (
            <Link key={t.label} href={href(t.value)} aria-current={type === t.value ? "page" : undefined}
              className={cn("rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors",
                type === t.value ? "border-primary bg-primary text-paper" : "border-line bg-paper hover:border-primary/40")}>
              {t.label}
            </Link>
          ))}
        </nav>
        <form action="/explore" className="flex gap-2 md:w-80" role="search">
          {type && <input type="hidden" name="type" value={type} />}
          <label htmlFor="q" className="sr-only">Search campaigns</label>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input id="q" name="q" defaultValue={q} placeholder="Search by title" className="h-11 pl-10" />
          </div>
          <Button type="submit" variant="secondary" className="h-11">Search</Button>
        </form>
      </div>

      {campaigns.length > 0 ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c) => <CampaignCard key={c.slug} campaign={c} />)}
        </div>
      ) : (
        <EmptyState className="mt-10" icon={SearchX} title="No campaigns found"
          description={q ? `Nothing matches “${q}”. Try another word.` : "There are no public campaigns of this type yet."}
          action={<Button asChild variant="secondary"><Link href="/explore">Clear filters</Link></Button>} />
      )}
    </div>
  );
}
