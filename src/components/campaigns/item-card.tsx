import Link from "next/link";
import { Check, ExternalLink } from "lucide-react";
import type { PublicCampaignItem } from "@/types";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { SmartImage } from "@/components/ui/smart-image";
import { formatMoney } from "@/lib/utils/money";
import { fundingPercent, remainingAmount } from "@/lib/utils/progress";
import { cn } from "@/lib/utils";

type ItemProps = { item: PublicCampaignItem; currency: string; slug: string; canContribute: boolean };

const numbers = (item: PublicCampaignItem) => {
  const raised = Number(item.raised_amount);
  const target = Number(item.target_amount);
  return { raised, target, remaining: remainingAmount(raised, target), percent: fundingPercent(raised, target) };
};

/** The most-wanted gift, shown large at the top of a wishlist. */
export function FeaturedGiftCard({ item, currency, slug, canContribute }: ItemProps) {
  const { raised, target, remaining, percent } = numbers(item);
  return (
    <article className="grid overflow-hidden rounded-lg border border-line bg-paper md:grid-cols-[1.15fr_1fr]">
      <SmartImage src={item.image_url} alt={item.title} kind="item" className="aspect-[4/3] w-full md:aspect-auto md:h-full" />
      <div className="flex flex-col justify-center p-6 md:p-10">
        <p className="text-sm font-semibold text-primary">{percent > 0 ? `${percent}% there` : "Most wanted"}</p>
        <h3 className="serif mt-2 text-3xl md:text-[34px]">{item.title}</h3>
        {item.description && <p className="mt-2 text-muted italic">“{item.description}”</p>}
        <p className="figure mt-4 font-semibold">{formatMoney(target, currency)}</p>
        <ProgressBar percent={percent} size="md" className="mt-3" label={`${item.title} progress`} />
        <div className="figure mt-2 flex justify-between text-sm">
          <span className="font-semibold">{formatMoney(raised, currency)} raised</span>
          <span className="text-muted">{formatMoney(remaining, currency)} to go</span>
        </div>
        {item.contributor_count > 0 && (
          <p className="mt-3 text-sm text-muted">
            {item.contributor_count} {item.contributor_count === 1 ? "person has" : "people have"} given so far. Any amount brings it closer.
          </p>
        )}
        {canContribute && (
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild><Link href={`/campaign/${slug}/checkout?item=${item.id}`}>Add to this gift</Link></Button>
            <Button asChild variant="secondary">
              <Link href={`/campaign/${slug}/checkout?item=${item.id}&amount=${remaining}`}>Give the rest ({formatMoney(remaining, currency)})</Link>
            </Button>
          </div>
        )}
        {item.external_product_url && <ProductLink href={item.external_product_url} />}
      </div>
    </article>
  );
}

/** A gift in the compact "Also on the list" layout. */
export function GiftRow({ item, currency, slug, canContribute }: ItemProps) {
  const { raised, target, remaining, percent } = numbers(item);
  return (
    <article className="flex gap-4 border-b border-line py-5">
      <SmartImage src={item.image_url} alt={item.title} kind="item" className="size-24 shrink-0 rounded-md sm:size-28" />
      <div className="min-w-0 flex-1">
        <h3 className="serif text-xl leading-snug">{item.title}</h3>
        <p className="figure mt-0.5 text-sm font-semibold">{formatMoney(target, currency)}</p>
        {item.description && <p className="mt-1 text-sm text-muted italic">“{item.description}”</p>}
        {raised > 0 && (
          <>
            <ProgressBar percent={percent} size="sm" className="mt-2" label={`${item.title} progress`} />
            <div className="figure mt-1 flex justify-between text-xs">
              <span className="font-semibold">{formatMoney(raised, currency)} raised</span>
              <span className="text-muted">{formatMoney(remaining, currency)} to go</span>
            </div>
          </>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          {canContribute && (
            <Link href={`/campaign/${slug}/checkout?item=${item.id}`} className="text-sm font-semibold text-primary hover:underline">
              {raised > 0 ? "Add to this gift" : "Give all or part"}
            </Link>
          )}
          {item.external_product_url && <ProductLink href={item.external_product_url} small />}
        </div>
      </div>
    </article>
  );
}

/** A gift that is fully funded, shown in the "Already given" row. */
export function GivenGift({ item }: { item: PublicCampaignItem }) {
  return (
    <figure className="w-28 shrink-0 text-center sm:w-32">
      <div className="relative mx-auto size-24 sm:size-28">
        <SmartImage src={item.image_url} alt={item.title} kind="item" className="size-full rounded-full" />
        <span className="absolute right-1 bottom-1 grid size-7 place-items-center rounded-full bg-leaf text-white ring-2 ring-cream">
          <Check className="size-4" strokeWidth={3} aria-label="Fully funded" />
        </span>
      </div>
      <figcaption className="mt-2 text-sm leading-snug font-medium">{item.title}</figcaption>
    </figure>
  );
}

/** An event budget category row. */
export function ExpenseCategoryRow({ item, currency, slug, canContribute }: ItemProps) {
  const { raised, target, percent } = numbers(item);
  return (
    <div className="flex flex-col gap-3 border-b border-line py-5 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="serif text-xl">{item.title}</h3>
          <p className="figure shrink-0 text-sm"><strong>{formatMoney(raised, currency)}</strong> <span className="text-muted">/ {formatMoney(target, currency)}</span></p>
        </div>
        {item.description && <p className="mt-0.5 text-sm text-muted">{item.description}</p>}
        <ProgressBar percent={percent} size="sm" className="mt-2.5" label={`${item.title} progress`} />
      </div>
      {canContribute && (
        <Button asChild size="sm" variant="secondary" className="self-start sm:self-center">
          <Link href={`/campaign/${slug}/checkout?item=${item.id}`}>Contribute</Link>
        </Button>
      )}
    </div>
  );
}

function ProductLink({ href, small }: { href: string; small?: boolean }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow"
      className={cn("inline-flex items-center gap-1 font-semibold text-muted hover:text-primary", small ? "text-xs" : "mt-4 text-sm")}>
      See an example of this <ExternalLink className="size-3" />
    </a>
  );
}
