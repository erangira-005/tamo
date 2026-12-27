import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, BadgeCheck, Eye, FlaskConical, Lock, MapPin, PauseCircle, Pencil, Users } from "lucide-react";
import { isDemoPayments, isDirectPayments, site } from "@/config/site";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { ProgressBar } from "@/components/ui/progress";
import { SmartImage } from "@/components/ui/smart-image";
import { ExpenseCategoryRow, FeaturedGiftCard, GiftRow, GivenGift } from "@/components/campaigns/item-card";
import { ShareButtons } from "@/components/campaigns/share-buttons";
import { SupportersList } from "@/components/campaigns/supporters-list";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { categoryLabel } from "@/lib/campaign-labels";
import { getCampaignPayout, getPublicCampaign, trackCampaignEvent } from "@/lib/data/public";
import { campaignUrl, daysUntil, formatDate } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";
import { fundingPercent, remainingAmount } from "@/lib/utils/progress";
import type { PublicCampaign } from "@/types";
import { ReportDialog } from "./report-dialog";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const campaign = await getPublicCampaign(slug).catch(() => null);
  if (!campaign) return { title: "List not found" };
  const description = campaign.description?.slice(0, 160) ?? undefined;
  return {
    title: campaign.title,
    description,
    // Unlisted and private pages should not be indexed by search engines.
    robots: campaign.visibility === "public" ? undefined : { index: false, follow: false },
    openGraph: { title: campaign.title, description, images: campaign.cover_image_url ? [campaign.cover_image_url] : undefined },
  };
}

function closedReason(c: PublicCampaign, deadlineDays: number | null, noPayout: boolean) {
  if (c.is_demo && !isDemoPayments) return "This is an example list, so it can't receive contributions.";
  if (c.status === "completed") return "This list has ended. Thank you to everyone who gave!";
  if (c.status === "paused") return "Contributions are paused for now.";
  if (c.visibility === "private") return "Private lists can't receive contributions.";
  if (deadlineDays !== null && deadlineDays < 0) return "The contribution deadline has passed.";
  if (noPayout) return `${c.organizer?.name ?? "The organizer"} hasn't added a mobile money number yet, so gifts can't be sent.`;
  return "Not accepting contributions.";
}

export default async function CampaignPage({ params }: Props) {
  const { slug } = await params;
  const campaign = await getPublicCampaign(slug);
  if (!campaign) notFound();
  await trackCampaignEvent(slug, "view"); // fast, and never throws

  const url = campaignUrl(site.url, campaign.slug);
  const raised = Number(campaign.raised_amount);
  const target = Number(campaign.target_amount);
  // Example lists only take (simulated) contributions while the whole site is in demo mode.
  const exampleOnly = campaign.is_demo && !isDemoPayments;
  // In direct mode guests pay the organizer's own number, so a list without one can't take gifts yet.
  const noPayout = isDirectPayments && campaign.accepts_contributions && !exampleOnly && !(await getCampaignPayout(slug));
  const canContribute = campaign.accepts_contributions && !exampleOnly && !noPayout;
  const deadlineDays = campaign.deadline ? daysUntil(campaign.deadline) : null;
  const eventDays = campaign.event_date ? daysUntil(campaign.event_date) : null;
  const organizer = campaign.organizer?.name ?? "the organizer";

  const categories = campaign.items.filter((i) => i.item_type === "expense_category");
  const wishes = campaign.items.filter((i) => i.item_type === "wishlist_item");
  const openWishes = wishes.filter((i) => i.status !== "funded" && Number(i.raised_amount) < Number(i.target_amount));
  const givenWishes = wishes.filter((i) => !openWishes.includes(i));
  // Most-wanted first: the open gift that's furthest along, then by list order.
  const [featured, ...rest] = [...openWishes].sort((a, b) => fundingPercent(Number(b.raised_amount), Number(b.target_amount)) - fundingPercent(Number(a.raised_amount), Number(a.target_amount)));
  const messages = campaign.supporters.filter((s) => s.message);
  const isWishlist = campaign.campaign_type === "wishlist";

  const primaryCta = canContribute ? (
    isWishlist ? (
      <Button asChild size="lg"><a href="#gifts">Choose a gift <ArrowDown /></a></Button>
    ) : (
      <Button asChild size="lg"><Link href={`/campaign/${campaign.slug}/checkout`}>Contribute</Link></Button>
    )
  ) : (
    <p className="inline-flex items-center gap-2 rounded-md bg-sage px-4 py-3 text-sm font-medium text-leaf">
      <PauseCircle className="size-4" aria-hidden /> {closedReason(campaign, deadlineDays, noPayout)}
    </p>
  );

  return (
    <div className="pb-24 lg:pb-0">
      {campaign.is_owner && (
        <div className="border-b border-gold/30 bg-gold/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm sm:px-6">
            <p className="flex flex-wrap items-center gap-2 text-gold-dark">
              <Eye className="size-4" aria-hidden /> This is your list, as guests see it · <CampaignStatusBadge status={campaign.status} />
              {campaign.visibility !== "public" && <Badge tone="neutral"><Lock /> {campaign.visibility}</Badge>}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {noPayout && (
                <Button asChild size="sm"><Link href={`/dashboard/campaigns/${campaign.id}/edit`}>Add your MoMo number to receive gifts</Link></Button>
              )}
              <Button asChild size="sm" variant="secondary"><Link href={`/dashboard/campaigns/${campaign.id}`}><Pencil /> Manage</Link></Button>
            </div>
          </div>
        </div>
      )}

      {/* HERO */}
      <section className="grid border-b border-line md:grid-cols-2">
        <div className="order-2 flex flex-col justify-center px-4 py-8 sm:px-8 md:order-1 md:py-14 lg:pl-[max(2rem,calc((100vw-72rem)/2+1.5rem))]">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">{categoryLabel(campaign.campaign_type, campaign.event_category)}</span>
            {campaign.verification_status === "verified" && <Badge tone="success"><BadgeCheck /> Verified</Badge>}
            {campaign.is_demo && <Badge tone="demo"><FlaskConical /> Example list</Badge>}
          </div>
          <h1 className="mt-3 text-[40px] text-primary sm:text-5xl lg:text-[56px]">{campaign.title}</h1>
          {(campaign.event_date || campaign.location) && (
            <p className="mt-4 font-semibold">
              {campaign.event_date && <>{formatDate(campaign.event_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</>}
              {eventDays !== null && eventDays > 0 && <span className="font-normal text-muted">, {eventDays} days to go</span>}
              {campaign.location && <span className="mt-1 flex items-center gap-1.5 font-normal text-muted"><MapPin className="size-4" />{campaign.location}</span>}
            </p>
          )}
          {campaign.description && <p className="mt-4 max-w-xl leading-relaxed whitespace-pre-line text-ink/85">{campaign.description}</p>}

          {!isWishlist && (
            <div className="mt-6 max-w-md">
              <p className="figure"><span className="serif text-3xl text-primary">{formatMoney(raised, campaign.currency)}</span> <span className="text-muted">of {formatMoney(target, campaign.currency)}</span></p>
              <ProgressBar percent={fundingPercent(raised, target)} className="mt-3" />
              <p className="figure mt-2 flex justify-between text-sm text-muted">
                <span>{fundingPercent(raised, target)}% there</span>
                <span><Users className="mr-1 inline size-3.5" />{campaign.contributor_count} {campaign.contributor_count === 1 ? "person" : "people"}</span>
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {primaryCta}
            <ShareButtons url={url} title={campaign.title} slug={campaign.slug} compact className="[&>a]:hidden sm:[&>a]:inline-flex" />
          </div>
          <div className="mt-6 flex items-center gap-3 text-sm">
            <Avatar name={campaign.organizer?.name} src={campaign.organizer?.avatar_url} className="size-8 text-xs" />
            <span className="text-muted">Made by <strong className="font-semibold text-ink">{organizer}</strong></span>
          </div>
          {isWishlist && canContribute && <p className="mt-3 text-sm text-muted">Give a whole gift or any part of one. You don&apos;t need an account.</p>}
        </div>
        <div className="relative order-1 bg-wall md:order-2 md:min-h-[440px]">
          <SmartImage src={campaign.cover_image_url} alt={campaign.title} kind={campaign.campaign_type} eager className="aspect-[16/10] w-full md:absolute md:inset-0 md:aspect-auto md:size-full" />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* WISHLIST */}
        {isWishlist && (
          <section id="gifts" className="scroll-mt-20 py-10 md:py-12">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="text-3xl sm:text-4xl">{openWishes.length} {openWishes.length === 1 ? "gift" : "gifts"} still to give</h2>
              {givenWishes.length > 0 && <a href="#given" className="text-sm text-muted underline">{givenWishes.length} already given</a>}
            </div>
            {featured && <div className="mt-6"><FeaturedGiftCard item={featured} currency={campaign.currency} slug={campaign.slug} canContribute={canContribute} /></div>}
            {rest.length > 0 && (
              <>
                <h3 className="serif mt-10 text-2xl">Also on the list</h3>
                <div className="mt-2 grid border-t border-line md:grid-cols-2 md:gap-x-10">
                  {rest.map((item) => <GiftRow key={item.id} item={item} currency={campaign.currency} slug={campaign.slug} canContribute={canContribute} />)}
                </div>
              </>
            )}
            {givenWishes.length > 0 && (
              <div id="given" className="mt-10 scroll-mt-20">
                <h3 className="serif text-2xl">Already given</h3>
                <p className="mt-1 text-sm text-muted">Thank you. These are taken care of.</p>
                <div className="mt-5 flex gap-4 overflow-x-auto pb-2">{givenWishes.map((item) => <GivenGift key={item.id} item={item} />)}</div>
              </div>
            )}
            {canContribute && (
              <p className="mt-8 text-sm text-muted">
                Prefer not to pick? <Link href={`/campaign/${campaign.slug}/checkout`} className="font-semibold text-primary underline">Give towards the whole list</Link> and {organizer} decides.
              </p>
            )}
          </section>
        )}

        {/* EVENT BUDGET */}
        {categories.length > 0 && (
          <section className="py-10 md:py-12">
            <h2 className="text-3xl sm:text-4xl">Where your contribution goes</h2>
            <p className="mt-2 text-muted">Give towards the whole day, or choose one part of the budget.</p>
            <div className="mt-6 border-t border-line">
              {categories.map((item) => <ExpenseCategoryRow key={item.id} item={item} currency={campaign.currency} slug={campaign.slug} canContribute={canContribute} />)}
            </div>
          </section>
        )}

        {/* PERSONAL GOAL: nothing else to list, so the goal itself is the focus */}
        {campaign.campaign_type === "personal_goal" && (
          <section className="py-10 md:py-12">
            <div className="rounded-lg border border-line bg-paper p-6 md:p-10">
              <h2 className="text-3xl">{formatMoney(remainingAmount(raised, target), campaign.currency)} still needed</h2>
              <ProgressBar percent={fundingPercent(raised, target)} size="lg" className="mt-5" />
              {deadlineDays !== null && deadlineDays >= 0 && <p className="mt-3 text-sm text-muted">Needed in {deadlineDays} days.</p>}
              {canContribute && <Button asChild size="lg" className="mt-6"><Link href={`/campaign/${campaign.slug}/checkout`}>Help make it happen</Link></Button>}
            </div>
          </section>
        )}
      </div>

      {/* MESSAGES */}
      {messages.length > 0 && (
        <section className="bg-blush">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-3xl sm:text-4xl">Messages for {organizer}</h2>
            <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {messages.slice(0, 9).map((m, i) => (
                <figure key={i}>
                  <blockquote className="serif text-xl leading-snug">{m.message}</blockquote>
                  <figcaption className="mt-2 text-sm text-muted">{m.name}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="border-t border-line py-10">
          <h2 className="text-2xl sm:text-3xl">Everyone who&apos;s given {campaign.contributor_count > 0 && <span className="text-muted">({campaign.contributor_count})</span>}</h2>
          <div className="mt-3 max-w-2xl"><SupportersList supporters={campaign.supporters} currency={campaign.currency} hideMessages={messages.length > 0} /></div>
        </section>

        <section className="flex flex-col justify-between gap-5 border-t border-line py-10 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl sm:text-3xl">Who else would like to be part of this?</h2>
            <p className="mt-1 text-muted">A few people giving a little each often does it.</p>
          </div>
          <ShareButtons url={url} title={campaign.title} slug={campaign.slug} />
        </section>
        {campaign.is_demo && (
          <p className="mb-6 rounded-md bg-gold/10 px-4 py-3 text-sm text-gold-dark">
            This is an example list with invented people. {isDemoPayments ? "Contributions to it use simulated payments." : "It can't receive contributions."}
          </p>
        )}
        <div className="border-t border-line py-6"><ReportDialog slug={campaign.slug} /></div>
      </div>

      {/* Sticky mobile CTA */}
      {canContribute && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream/95 p-3 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-md items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="figure truncate text-sm font-semibold text-primary">{formatMoney(raised, campaign.currency)} raised</p>
              <p className="truncate text-xs text-muted">of {formatMoney(target, campaign.currency)}</p>
            </div>
            {isWishlist ? (
              <Button asChild><a href="#gifts">Choose a gift</a></Button>
            ) : (
              <Button asChild><Link href={`/campaign/${campaign.slug}/checkout`}>Contribute</Link></Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
