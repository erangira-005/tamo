import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { XCircle } from "lucide-react";
import { getPaymentStatus } from "@/lib/payments/supabase-store";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Payment not completed", robots: { index: false } };

export default async function PaymentFailedPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref = "" } = await searchParams;
  const status = await getPaymentStatus(ref);
  if (status?.status === "successful") redirect(`/payment/success?ref=${ref}`);
  if (status?.status === "pending") redirect(`/payment/pending?ref=${ref}`);

  return (
    <div className="mx-auto max-w-md px-4 py-14 text-center">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-danger/12 text-danger"><XCircle className="size-8" /></div>
      <h1 className="mt-5 text-2xl font-extrabold text-primary-dark">Payment not completed</h1>
      <p className="mt-2 text-muted">
        {(status?.failure_reason ?? "The payment was declined or cancelled").replace(/\.?$/, ".")} You have not been charged, and nothing was added to the campaign total.
      </p>
      {status && <p className="mt-3 font-mono text-xs text-muted">Reference: {status.reference}</p>}
      <div className="mt-8 flex flex-col gap-3">
        {status && <Button asChild size="lg"><Link href={`/campaign/${status.campaign_slug}/checkout`}>Try again</Link></Button>}
        <Button asChild size="lg" variant="secondary"><Link href={status ? `/campaign/${status.campaign_slug}` : "/"}>Return to campaign</Link></Button>
      </div>
      <p className="mt-6 text-xs text-muted">Common reasons: the prompt wasn&apos;t approved in time, insufficient balance, or a wrong PIN.</p>
    </div>
  );
}
