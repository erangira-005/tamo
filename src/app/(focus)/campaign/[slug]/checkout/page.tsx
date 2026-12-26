import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCampaignPayout, getPublicCampaign } from "@/lib/data/public";
import { isDemoPayments, isDirectPayments } from "@/config/site";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Contribute", robots: { index: false } };

export default async function CheckoutPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ item?: string; amount?: string }>;
}) {
  const { slug } = await params;
  const { item, amount } = await searchParams;
  const campaign = await getPublicCampaign(slug);
  if (!campaign) notFound();
  const payout = isDirectPayments ? await getCampaignPayout(slug) : null;
  const exampleOnly = campaign.is_demo && !isDemoPayments;
  const canPay = campaign.accepts_contributions && !exampleOnly && (!isDirectPayments || payout !== null);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <Link href={`/campaign/${slug}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Back to the list
      </Link>
      {canPay ? (
        <CheckoutFlow
          campaign={{
            slug: campaign.slug,
            title: campaign.title,
            currency: campaign.currency,
            campaign_type: campaign.campaign_type,
            cover_image_url: campaign.cover_image_url,
            organizerName: campaign.organizer?.name ?? null,
            items: campaign.items.map((i) => ({
              id: i.id,
              title: i.title,
              item_type: i.item_type,
              remaining: Math.max(0, Number(i.target_amount) - Number(i.raised_amount)),
              funded: i.status === "funded",
            })),
          }}
          initialItemId={item ?? null}
          initialAmount={amount ? Number(amount) : null}
          demoMode={isDemoPayments}
          payout={payout}
        />
      ) : (
        <div className="mt-10 rounded-[var(--radius-card)] border border-line bg-paper p-8 text-center">
          <h1 className="text-xl font-bold">This list is not taking contributions</h1>
          <p className="mt-2 text-muted">
            {exampleOnly ? "This is an example list, so it can't receive contributions." : campaign.accepts_contributions ? "The organizer hasn't added where to send contributions yet." : "It may be paused, finished or private."}
          </p>
          <Button asChild className="mt-6"><Link href={`/campaign/${slug}`}>Back to the list</Link></Button>
        </div>
      )}
    </div>
  );
}
