import Link from "next/link";
import { CheckCircle2, ExternalLink, Users } from "lucide-react";
import type { PublicCampaignItem } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { SmartImage } from "@/components/ui/smart-image";
import { formatMoney } from "@/lib/utils/money";
import { fundingPercent, remainingAmount } from "@/lib/utils/progress";

/** A wishlist gift with group-gifting progress. */
export function WishlistItemCard({ item, currency, slug, canContribute }: { item: PublicCampaignItem; currency: string; slug: string; canContribute: boolean }) {
  const raised = Number(item.raised_amount);
  const target = Number(item.target_amount);
  const remaining = remainingAmount(raised, target);
  const funded = item.status === "funded" || remaining === 0;
  return (
    <article className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper">
      <div className="relative aspect-[4/3]">
        <SmartImage src={item.image_url} alt={item.title} kind="item" className="size-full" />
        {funded && (
          <div className="absolute inset-0 grid place-items-center bg-primary-dark/55">
            <Badge tone="success" className="bg-paper px-3 py-1 text-sm"><CheckCircle2 /> Fully funded</Badge>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold">{item.title}</h3>
          <p className="figure shrink-0 font-bold text-primary">{formatMoney(target, currency)}</p>
        </div>
        {item.description && <p className="mt-1 text-sm text-muted">{item.description}</p>}
        {item.external_product_url && (
          <a href={item.external_product_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            View example product <ExternalLink className="size-3" />
          </a>
        )}
        <div className="mt-auto pt-4">
          <ProgressBar percent={fundingPercent(raised, target)} size="sm" label={`${item.title} progress`} />
          <div className="mt-2 flex justify-between text-xs text-muted">
            <span><span className="figure font-semibold text-ink">{formatMoney(raised, currency)}</span> raised</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3" />{item.contributor_count}</span>
          </div>
          {!funded && canContribute && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button asChild size="sm"><Link href={`/campaign/${slug}/checkout?item=${item.id}`}>Chip in</Link></Button>
              <Button asChild size="sm" variant="secondary">
                <Link href={`/campaign/${slug}/checkout?item=${item.id}&amount=${remaining}`} title={`Pay the remaining ${formatMoney(remaining, currency)}`}>Gift the rest</Link>
              </Button>
            </div>
          )}
          {!funded && <p className="mt-2 text-center text-xs text-muted">{formatMoney(remaining, currency)} still needed</p>}
        </div>
      </div>
    </article>
  );
}

/** An event budget category row. */
export function ExpenseCategoryRow({ item, currency, slug, canContribute }: { item: PublicCampaignItem; currency: string; slug: string; canContribute: boolean }) {
  const raised = Number(item.raised_amount);
  const target = Number(item.target_amount);
  const percent = fundingPercent(raised, target);
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-semibold">{item.title}</h3>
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
