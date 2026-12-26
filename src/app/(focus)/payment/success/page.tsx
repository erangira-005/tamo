import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, FlaskConical } from "lucide-react";
import { getReceipt } from "@/lib/data/public";
import { getPaymentStatus } from "@/lib/payments/supabase-store";
import { paymentMethodLabels } from "@/lib/campaign-labels";
import { formatDateTime } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";
import { Button } from "@/components/ui/button";
import { PrintButton } from "./print-button";
import { RememberGift } from "@/components/campaigns/remember-gift";

export const metadata: Metadata = { title: "Contribution confirmed", robots: { index: false } };

export default async function PaymentSuccessPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref = "" } = await searchParams;
  // get_receipt only returns data for CONFIRMED payments, so this page can
  // never show a receipt for something that hasn't actually succeeded.
  const receipt = await getReceipt(ref);
  if (!receipt) {
    const status = await getPaymentStatus(ref);
    if (status?.status === "pending") redirect(`/payment/pending?ref=${ref}`);
    if (status?.status === "failed") redirect(`/payment/failed?ref=${ref}`);
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Receipt not found</h1>
        <p className="mt-2 text-muted">Check the link or reference number.</p>
        <Button asChild className="mt-6"><Link href="/">Go home</Link></Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <RememberGift reference={receipt.reference} title={receipt.campaign_title} slug={receipt.campaign_slug} />
      <div className="text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-success/12 text-success">
          <CheckCircle2 className="size-8" />
        </div>
        <h1 className="mt-5 text-2xl text-primary-dark">Thank you{receipt.is_anonymous ? "" : `, ${receipt.contributor_name.split(" ")[0]}`}!</h1>
        <p className="mt-2 text-muted">Your contribution to <strong className="text-ink">{receipt.campaign_title}</strong> has been confirmed.</p>
      </div>

      {receipt.is_demo && (
        <p className="mt-6 flex items-start gap-2 rounded-md border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-dark">
          <FlaskConical className="mt-0.5 size-4 shrink-0" /> Demo receipt — this payment was simulated. No real money was charged.
        </p>
      )}

      <section aria-label="Receipt" className="mt-6 rounded-[var(--radius-card)] border border-line bg-paper p-6 shadow-[var(--shadow-soft)] print:shadow-none">
        <p className="text-xs font-bold tracking-widest text-muted uppercase">Receipt</p>
        <p className="figure mt-1 text-3xl text-primary">{formatMoney(receipt.amount, receipt.currency)}</p>
        <dl className="mt-5 space-y-2.5 text-sm">
          {[
            ["Reference", <span key="r" className="font-mono">{receipt.reference}</span>],
            ["Campaign", receipt.campaign_title],
            ...(receipt.item_title ? [["Towards", receipt.item_title]] : []),
            ["From", receipt.contributor_name + (receipt.is_anonymous ? " (shown as Anonymous)" : "")],
            ["Paid with", paymentMethodLabels[receipt.payment_method].label],
            ["Confirmed", formatDateTime(receipt.confirmed_at)],
          ].map(([label, value]) => (
            <div key={String(label)} className="flex justify-between gap-4">
              <dt className="text-muted">{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {receipt.thank_you_message && (
        <figure className="mt-6 rounded-[var(--radius-card)] bg-primary p-6 text-paper">
          <blockquote className="text-lg leading-relaxed">“{receipt.thank_you_message}”</blockquote>
          <figcaption className="mt-3 text-sm text-gold">— {receipt.organizer_name ?? "The organizer"}</figcaption>
        </figure>
      )}

      <div className="mt-8 flex flex-col gap-3 print:hidden">
        <Button asChild size="lg"><Link href={`/campaign/${receipt.campaign_slug}`}>Back to the list</Link></Button>
        <PrintButton />
      </div>
      <p className="mt-6 text-center text-xs text-muted print:hidden">
        Saved under <Link href="/given" className="underline">Gifts you&apos;ve given</Link> on this phone. Keep this page&apos;s link to see your receipt again.
      </p>
    </div>
  );
}
