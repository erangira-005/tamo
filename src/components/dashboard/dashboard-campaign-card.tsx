import Link from "next/link";
import { ExternalLink, Settings2 } from "lucide-react";
import type { CampaignWithProgress } from "@/lib/data/dashboard";
import type { CampaignStatus, CampaignType } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { SmartImage } from "@/components/ui/smart-image";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { campaignTypes } from "@/lib/campaign-labels";
import { formatMoney } from "@/lib/utils/money";
import { fundingPercent } from "@/lib/utils/progress";

export function DashboardCampaignCard({ campaign }: { campaign: CampaignWithProgress }) {
  const type = campaign.campaign_type as CampaignType;
  const percent = fundingPercent(campaign.raised_amount, Number(campaign.target_amount));
  return (
    <article className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper shadow-[var(--shadow-soft)]">
      <div className="relative aspect-[16/8] overflow-hidden">
        <SmartImage src={campaign.cover_image_url} alt="" kind={type} className="size-full" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          <CampaignStatusBadge status={campaign.status as CampaignStatus} />
          {campaign.is_demo && <Badge tone="demo" className="bg-paper">Demo</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold text-gold-dark">{campaignTypes[type].label}</p>
        <h3 className="mt-1 line-clamp-2 font-bold">{campaign.title}</h3>
        <div className="mt-auto pt-4">
          <ProgressBar percent={percent} size="sm" />
          <div className="mt-2 flex justify-between text-sm">
            <span className="figure font-bold text-primary">{formatMoney(campaign.raised_amount, campaign.currency)}</span>
            <span className="text-muted">of {formatMoney(Number(campaign.target_amount), campaign.currency)}</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button asChild size="sm"><Link href={`/dashboard/campaigns/${campaign.id}`}><Settings2 /> Manage</Link></Button>
            <Button asChild size="sm" variant="secondary"><Link href={`/campaign/${campaign.slug}`}><ExternalLink /> View</Link></Button>
          </div>
        </div>
      </div>
    </article>
  );
}
