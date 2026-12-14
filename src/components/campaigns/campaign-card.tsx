import Link from "next/link";
import { Users } from "lucide-react";
import type { CampaignSummary } from "@/types";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { SmartImage } from "@/components/ui/smart-image";
import { categoryLabel } from "@/lib/campaign-labels";
import { formatMoney } from "@/lib/utils/money";
import { fundingPercent } from "@/lib/utils/progress";

export function CampaignCard({ campaign }: { campaign: CampaignSummary }) {
  const raised = Number(campaign.raised_amount);
  const target = Number(campaign.target_amount);
  const percent = fundingPercent(raised, target);
  return (
    <Link
      href={`/campaign/${campaign.slug}`}
      className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-lift)]"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <SmartImage src={campaign.cover_image_url} alt="" kind={campaign.campaign_type} className="size-full transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          <Badge className="bg-paper/95 text-ink backdrop-blur">{categoryLabel(campaign.campaign_type, campaign.event_category)}</Badge>
          {campaign.is_demo && <Badge tone="demo" className="bg-paper/95">Demo</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-[17px] leading-snug font-bold">{campaign.title}</h3>
        <div className="mt-auto pt-5">
          <ProgressBar percent={percent} size="sm" />
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <p className="figure text-base font-bold text-primary">{formatMoney(raised, campaign.currency)}</p>
              <p className="text-xs text-muted">raised of {formatMoney(target, campaign.currency)}</p>
            </div>
            <div className="text-right text-xs text-muted">
              <p className="figure text-sm font-bold text-ink">{percent}%</p>
              <p className="inline-flex items-center gap-1"><Users className="size-3" aria-hidden />{campaign.contributor_count}</p>
            </div>
          </div>
          <span className="mt-4 inline-flex text-sm font-semibold text-primary group-hover:underline">View campaign →</span>
        </div>
      </div>
    </Link>
  );
}
