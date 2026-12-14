import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, Clock, Eye, FlaskConical, Lock, MapPin, PauseCircle, Pencil } from "lucide-react";
import { site } from "@/config/site";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { SmartImage } from "@/components/ui/smart-image";
import { FundingSummary } from "@/components/campaigns/funding-summary";
import { ExpenseCategoryRow, WishlistItemCard } from "@/components/campaigns/item-card";
import { ShareButtons } from "@/components/campaigns/share-buttons";
import { SupportersList } from "@/components/campaigns/supporters-list";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { categoryLabel } from "@/lib/campaign-labels";
import { getPublicCampaign } from "@/lib/data/public";
import { campaignUrl, daysUntil, formatDate } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";
import { ReportDialog } from "./report-dialog";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const campaign = await getPublicCampaign(slug).catch(() => null);
  if (!campaign) return { title: "Campaign not found" };
  const description = campaign.description?.slice(0, 160) ?? undefined;
  return {
    title: campaign.title,
    description,
    // Unlisted and private pages should not be indexed by search engines.
    robots: campaign.visibility === "public" ? undefined : { index: false, follow: false },
    openGraph: { title: campaign.title, description, images: campaign.cover_image_url ? [campaign.cover_image_url] : undefined },
  };
}

export default async function CampaignPage({ params }: Props) {
  const { slug } = await params;
  const campaign = await getPublicCampaign(slug);
  if (!campaign) notFound();

  const url = campaignUrl(site.url, campaign.slug);
  const raised = Number(campaign.raised_amount);
  const target = Number(campaign.target_amount);
  const canContribute = campaign.accepts_contributions;
  const expenseCategories = campaign.items.filter((i) => i.item_type === "expense_category");
  const wishlistItems = campaign.items.filter((i) => i.item_type === "wishlist_item");
  const deadlineDays = campaign.deadline ? daysUntil(campaign.deadline) : null;

  const contributeCta = canContribute ? (
    <Button asChild size="lg" className="w-full"><Link href={`/campaign/${campaign.slug}/checkout`}>Contribute now</Link></Button>
  ) : (
    <div className="rounded-xl bg-sage px-4 py-3 text-center text-sm font-medium text-primary">
      <PauseCircle className="mr-1.5 inline size-4" aria-hidden />
      {campaign.status === "completed" ? "This campaign has ended. Thank you!" : campaign.status === "paused" ? "Contributions are paused for now." : campaign.visibility === "private" ? "Private campaigns can't receive contributions." : deadlineDays !== null && deadlineDays < 0 ? "The contribution deadline has passed." : "Not accepting contributions."}
    </div>
  );

  return (
    <div className="pb-28 lg:pb-16">
      {campaign.is_owner && (
        <div className="border-b border-gold/30 bg-gold/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm sm:px-6">
            <p className="flex items-center gap-2 text-gold-dark">
              <Eye className="size-4" aria-hidden /> You are viewing your own campaign · <CampaignStatusBadge status={campaign.status} />
              {campaign.visibility !== "public" && <Badge tone="neutral"><Lock /> {campaign.visibility}</Badge>}
            </p>
            <Button asChild size="sm" variant="secondary"><Link href={`/dashboard/campaigns/${campaign.id}`}><Pencil /> Manage campaign</Link></Button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{categoryLabel(campaign.campaign_type, campaign.event_category)}</Badge>
          {campaign.verification_status === "verified" && <Badge tone="success"><BadgeCheck /> Verified organizer</Badge>}
          {campaign.is_demo && <Badge tone="demo"><FlaskConical /> Demonstration campaign</Badge>}
        </div>
        <h1 className="mt-3 text-3xl leading-tight font-extrabold text-primary-dark sm:text-[44px]">{campaign.title}</h1>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px] lg:gap-10">
          {/* MAIN */}
          <div className="min-w-0">
            <SmartImage src={campaign.cover_image_url} alt={campaign.title} kind={campaign.campaign_type} eager className="aspect-[16/9] w-full rounded-[var(--radius-card)]" />

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
              <div className="flex items-center gap-3">
                <Avatar name={campaign.organizer?.name} src={campaign.organizer?.avatar_url} />
                <div>
                  <p className="text-xs text-muted">Organized by</p>
                  <p className="font-semibold">{campaign.organizer?.name ?? "Organizer"}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
                {campaign.event_date && <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" />{formatDate(campaign.event_date, { weekday: "short" })}</span>}
                {campaign.location && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{campaign.location}</span>}
                {deadlineDays !== null && deadlineDays >= 0 && <span className="inline-flex items-center gap-1.5"><Clock className="size-4" />{deadlineDays === 0 ? "Last day to contribute" : `${deadlineDays} days left`}</span>}
              </div>
            </div>

            {/* Mobile funding card */}
            <Card className="mt-6 lg:hidden">
              <CardContent>
                <FundingSummary raised={raised} target={target} currency={campaign.currency} contributors={campaign.contributor_count} />
              </CardContent>
            </Card>

            <section className="mt-8">
              <h2 className="text-xl font-bold">About this {campaign.campaign_type === "personal_goal" ? "goal" : campaign.campaign_type}</h2>
              <p className="mt-3 leading-relaxed whitespace-pre-line text-ink/85">{campaign.description}</p>
            </section>

            {expenseCategories.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-bold">Where your contribution goes</h2>
                <p className="mt-1 text-sm text-muted">Contribute to the overall event, or choose a specific part of the budget.</p>
                <div className="mt-3 divide-y divide-line">
                  {expenseCategories.map((item) => (
                    <ExpenseCategoryRow key={item.id} item={item} currency={campaign.currency} slug={campaign.slug} canContribute={canContribute} />
                  ))}
                </div>
              </section>
            )}

            {wishlistItems.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-bold">Wishlist</h2>
                <p className="mt-1 text-sm text-muted">Friends can chip in together. A gift is marked funded once confirmed contributions reach its price.</p>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  {wishlistItems.map((item) => (
                    <WishlistItemCard key={item.id} item={item} currency={campaign.currency} slug={campaign.slug} canContribute={canContribute} />
                  ))}
                </div>
                <p className="mt-4 text-xs text-muted">Contributions are sent to the organizer as money towards each gift. {""}
                  Tamo does not buy or deliver products.</p>
              </section>
            )}

            <section className="mt-10">
              <h2 className="text-xl font-bold">Supporters {campaign.contributor_count > 0 && <span className="text-muted">({campaign.contributor_count})</span>}</h2>
              <div className="mt-2"><SupportersList supporters={campaign.supporters} currency={campaign.currency} /></div>
            </section>

            <div className="mt-10 border-t border-line pt-6"><ReportDialog slug={campaign.slug} /></div>
          </div>

          {/* SIDEBAR */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-4">
              <Card>
                <CardContent className="space-y-6">
                  <FundingSummary raised={raised} target={target} currency={campaign.currency} contributors={campaign.contributor_count} />
                  {contributeCta}
                  <div className="border-t border-line pt-5">
                    <p className="mb-3 text-sm font-semibold">Share with family &amp; friends</p>
                    <ShareButtons url={url} title={campaign.title} compact />
                  </div>
                </CardContent>
              </Card>
              {campaign.is_demo && (
                <p className="rounded-xl bg-gold/10 px-4 py-3 text-xs leading-relaxed text-gold-dark">
                  This is a demonstration campaign with fictional people. Contributions use simulated payments — no real money moves.
                </p>
              )}
            </div>
          </aside>
        </div>

        {/* Mobile share */}
        <div className="mt-8 lg:hidden">
          <p className="mb-3 text-sm font-semibold">Share with family &amp; friends</p>
          <ShareButtons url={url} title={campaign.title} />
        </div>
      </div>

      {/* Sticky mobile CTA (or the reason contributions are closed) */}
      {!canContribute && <div className="mx-auto mt-6 max-w-6xl px-4 lg:hidden">{contributeCta}</div>}
      {canContribute && <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="figure truncate text-sm font-bold text-primary">{formatMoney(raised, campaign.currency)}</p>
            <p className="truncate text-xs text-muted">of {formatMoney(target, campaign.currency)}</p>
          </div>
          <div className="w-44">{contributeCta}</div>
        </div>
      </div>}
    </div>
  );
}
