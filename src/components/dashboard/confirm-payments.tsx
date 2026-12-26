"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Smartphone, X } from "lucide-react";
import type { ContributionRow } from "@/lib/data/dashboard";
import { confirmDirectPayment } from "@/app/dashboard/contributions/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { formatDateTime } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";

/**
 * Payments guests say they sent straight to the organizer. Nothing counts
 * until the organizer checks their mobile money and taps "Received".
 */
export function ConfirmPayments({ rows }: { rows: ContributionRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const pending = rows.filter((r) => r.is_direct && r.status === "pending");
  if (pending.length === 0) return null;

  async function decide(row: ContributionRow, received: boolean) {
    setBusy(row.id);
    const res = await confirmDirectPayment(row.id, received);
    setBusy(null);
    if (res.ok) {
      toast.success(received ? `${formatMoney(row.amount, row.currency)} from ${row.contributor_name} confirmed` : "Marked as not received");
      router.refresh();
    } else toast.error(res.error ?? "Could not update");
  }

  return (
    <section className="mb-6 rounded-[var(--radius-card)] border-2 border-gold/50 bg-gold/10 p-4 sm:p-5" aria-labelledby="to-confirm">
      <h2 id="to-confirm" className="text-lg font-bold">
        {pending.length} payment{pending.length === 1 ? "" : "s"} to confirm
      </h2>
      <p className="mt-1 text-sm text-muted">Check your mobile money messages. Only confirm what actually arrived; it can&apos;t be undone.</p>
      <ul className="mt-4 space-y-3">
        {pending.map((row) => (
          <li key={row.id} className="flex flex-col gap-3 rounded-2xl bg-paper p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {row.contributor_name} <span className="figure text-primary">{formatMoney(row.amount, row.currency)}</span>
              </p>
              <p className="text-sm text-muted">
                {row.campaign_title}{row.item_title ? ` · ${row.item_title}` : ""} · {formatDateTime(row.created_at)}
              </p>
              {row.sender_phone && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm"><Smartphone className="size-3.5 text-muted" /> Sent from {row.sender_phone.replace(/^\+250/, "0")}</p>
              )}
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => decide(row, true)} loading={busy === row.id}><Check /> Received</Button>
              <ConfirmDialog tone="danger" trigger={<Button size="sm" variant="secondary" disabled={busy === row.id}><X /> Not received</Button>}
                title="Mark as not received?" confirmLabel="Not received"
                description={`${row.contributor_name}'s ${formatMoney(row.amount, row.currency)} won't count, and this can't be undone. Check your messages first.`}
                onConfirm={() => decide(row, false)} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
