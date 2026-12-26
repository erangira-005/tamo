import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPaymentStatus } from "@/lib/payments/supabase-store";
import { Button } from "@/components/ui/button";
import { PendingStatus } from "./pending-status";
import { RememberGift } from "@/components/campaigns/remember-gift";

export const metadata: Metadata = { title: "Confirming payment", robots: { index: false } };

export default async function PaymentPendingPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref = "" } = await searchParams;
  const status = await getPaymentStatus(ref);
  if (!status) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Payment not found</h1>
        <Button asChild className="mt-6"><Link href="/">Go home</Link></Button>
      </div>
    );
  }
  if (status.status === "successful") redirect(`/payment/success?ref=${ref}`);
  if (status.status === "failed") redirect(`/payment/failed?ref=${ref}`);
  return (
    <>
    <RememberGift reference={status.reference} title={status.campaign_title} slug={status.campaign_slug} />
    <PendingStatus reference={status.reference} campaignSlug={status.campaign_slug} campaignTitle={status.campaign_title}
      isDemo={status.is_demo} isDirect={status.provider_name === "direct"} />
    </>
  );
}
