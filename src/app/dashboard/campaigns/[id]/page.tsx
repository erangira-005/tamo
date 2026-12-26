import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Pencil, PartyPopper } from "lucide-react";
import { site } from "@/config/site";
import { requireUser } from "@/lib/auth";
import { getCampaignStats, getMyCampaign } from "@/lib/data/dashboard";
import { isDirectPayments } from "@/config/site";
import { paymentMethodLabels } from "@/lib/campaign-labels";
import { campaignTypes, visibilityLabels } from "@/lib/campaign-labels";
import { campaignUrl, formatDate } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";
import { fundingPercent } from "@/lib/utils/progress";
import { PageHeader } from "@/components/dashboard/page-header";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { FundingSummary } from "@/components/campaigns/funding-summary";
import { ShareButtons } from "@/components/campaigns/share-buttons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import type { CampaignStatus, CampaignType, Visibility } from "@/types";
import { StatusActions } from "./status-actions";

export const metadata: Metadata = { title: "Manage campaign" };

export default async function ManageCampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ published?: string }> }) {
  const { id } = await params;
  const { published } = await searchParams;
  const user = await requireUser();
  const data = await getMyCampaign(user.id, id);
  if (!data) notFound();
  const { campaign, items, raised, successfulCount, pendingCount } = data;
  const stats = await getCampaignStats(campaign.id);
  const status = campaign.status as CampaignStatus;
  const url = campaignUrl(site.url, campaign.slug);
  const editable = !["archived", "suspended"].includes(status);

  return (
    <>
      {published && (
        <div className="mb-6 flex items-start gap-3 rounded-[var(--radius-card)] bg-primary p-5 text-paper">
          <PartyPopper className="mt-0.5 size-6 shrink-0 text-gold" />
          <div>
            <p className="font-bold">Your campaign is live!</p>
            <p className="text-sm text-paper/80">Share the link below with your WhatsApp groups, family and friends.</p>
          </div>
        </div>
      )}
      <PageHeader
        title={campaign.title}
        description={`${campaignTypes[campaign.campaign_type as CampaignType].label} · created ${formatDate(campaign.created_at)}`}
        actions={
          <>
            {editable && <Button asChild variant="secondary"><Link href={`/dashboard/campaigns/${campaign.id}/edit`}><Pencil /> Edit</Link></Button>}
            <Button asChild variant="secondary"><Link href={`/campaign/${campaign.slug}`}><ExternalLink /> {status === "draft" ? "Preview" : "View page"}</Link></Button>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <CampaignStatusBadge status={status} />
        <Badge tone="neutral">{visibilityLabels[campaign.visibility as Visibility].label}</Badge>
        {campaign.is_demo && <Badge tone="demo">Demo</Badge>}
        {campaign.verification_status === "verified" && <Badge tone="success">Verified</Badge>}
      </div>
      {status === "suspended" && (
        <p className="mb-6 rounded-md bg-danger/10 px-4 py-3 text-sm text-danger">This campaign was suspended by the Impano team and is hidden from the public. Contact {""}support to resolve it.</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardContent>
              <FundingSummary raised={raised} target={Number(campaign.target_amount)} currency={campaign.currency} contributors={successfulCount} />
              {pendingCount > 0 && (
                <p className="mt-3 text-sm text-muted">
                  {pendingCount} payment{pendingCount > 1 ? "s" : ""} waiting for confirmation (not included above).{" "}
                  {isDirectPayments && <Link href="/dashboard/contributions?status=pending" className="font-semibold text-primary underline">Confirm now</Link>}
                </p>
              )}
            </CardContent>
          </Card>

          {items.length > 0 && (
            <Card>
              <CardHeader><CardTitle>{campaign.campaign_type === "event" ? "Budget categories" : "Wishlist items"}</CardTitle></CardHeader>
              <CardContent>
                <ul className="divide-y divide-line">
                  {items.map((i) => (
                    <li key={i.id} className="py-3.5">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-semibold">{i.title} {i.status === "funded" && <Badge tone="success">Funded</Badge>} {i.status === "archived" && <Badge>Hidden</Badge>}</span>
                        <span className="figure shrink-0"><strong>{formatMoney(i.raised_amount, campaign.currency)}</strong> <span className="text-muted">/ {formatMoney(Number(i.target_amount), campaign.currency)}</span></span>
                      </div>
                      <ProgressBar percent={fundingPercent(i.raised_amount, Number(i.target_amount))} size="sm" className="mt-2" />
                      <p className="mt-1 text-xs text-muted">{i.successful_count} contribution{i.successful_count === 1 ? "" : "s"}</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <Button asChild variant="link"><Link href={`/dashboard/contributions?campaign=${campaign.id}`}>See all contributions to this campaign →</Link></Button>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Share</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {status === "draft" ? (
                <p className="text-sm text-muted">Publish your campaign to start sharing it.</p>
              ) : campaign.visibility === "private" ? (
                <p className="text-sm text-muted">This campaign is private. Change visibility to Public or Unlisted to share it.</p>
              ) : (
                <>
                  <p className="rounded-md bg-cream px-3 py-2.5 font-mono text-xs break-all">{url}</p>
                  <ShareButtons url={url} title={campaign.title} slug={campaign.slug} compact />
                  <p className="text-sm text-muted"><strong className="figure text-ink">{stats.views}</strong> visits · <strong className="figure text-ink">{stats.shares}</strong> shares by guests</p>
                </>
              )}
            </CardContent>
          </Card>
          {isDirectPayments && (
            <Card>
              <CardHeader><CardTitle>Guests send money to</CardTitle></CardHeader>
              <CardContent className="text-sm">
                {campaign.payout_number ? (
                  <>
                    <p className="figure text-lg font-bold">{campaign.payout_number.replace(/^\+250/, "0")}</p>
                    <p className="text-muted">{campaign.payout_name} · {paymentMethodLabels[campaign.payout_method as "mtn_momo"]?.label}</p>
                    <p className="mt-3 text-muted">Confirm each payment under <Link href="/dashboard/contributions?status=pending" className="font-semibold text-primary underline">Contributions</Link> once it arrives.</p>
                  </>
                ) : (
                  <p className="text-danger">Not set yet. Guests can&apos;t contribute until you add a mobile money number (Edit → Settings).</p>
                )}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Campaign status</CardTitle></CardHeader>
            <CardContent><StatusActions campaignId={campaign.id} status={status} /></CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
