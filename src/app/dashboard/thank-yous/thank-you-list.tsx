"use client";

import { useState } from "react";
import { Check, Copy, Heart, MessageCircle, Undo2 } from "lucide-react";
import type { ContributionRow } from "@/lib/data/dashboard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toaster";
import { formatDate } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";
import { setThanked } from "../contributions/actions";

function thankYouText(r: ContributionRow) {
  const first = r.contributor_name.split(" ")[0];
  return `Hi ${first}, thank you so much for your gift towards ${r.item_title ? `the ${r.item_title.toLowerCase()} for ` : ""}${r.campaign_title}. It means a lot to us. Murakoze cyane!`;
}

export function ThankYouList({ rows }: { rows: ContributionRow[] }) {
  // Optimistic local state so ticking feels instant.
  const [thanked, setThankedState] = useState<Record<string, boolean>>(() => Object.fromEntries(rows.map((r) => [r.id, Boolean(r.thanked_at)])));
  if (rows.length === 0) {
    return <EmptyState icon={Heart} title="No one to thank yet" description="When contributions are confirmed, the people who gave appear here." />;
  }
  const toThank = rows.filter((r) => !thanked[r.id]);
  const done = rows.filter((r) => thanked[r.id]);

  async function toggle(r: ContributionRow, value: boolean) {
    setThankedState((s) => ({ ...s, [r.id]: value }));
    const res = await setThanked(r.id, value);
    if (!res.ok) {
      setThankedState((s) => ({ ...s, [r.id]: !value }));
      toast.error("Could not save. Try again.");
    }
  }

  async function copy(r: ContributionRow) {
    try {
      await navigator.clipboard.writeText(thankYouText(r));
      toast.success("Message copied");
    } catch {
      toast.error("Could not copy");
    }
  }

  const row = (r: ContributionRow, isDone: boolean) => (
    <li key={r.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{r.contributor_name} <span className="figure font-bold text-primary">{formatMoney(r.amount, r.currency)}</span></p>
        <p className="text-sm text-muted">{r.item_title ? `${r.item_title} · ` : ""}{r.campaign_title} · {formatDate(r.confirmed_at ?? r.created_at)}</p>
        {r.message && <p className="mt-1.5 text-sm italic">“{r.message}”</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {!isDone && r.sender_phone && (
          <Button asChild size="sm" variant="secondary">
            <a href={`https://wa.me/${r.sender_phone.replace(/^\+/, "")}?text=${encodeURIComponent(thankYouText(r))}`} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a>
          </Button>
        )}
        {!isDone && <Button size="sm" variant="secondary" onClick={() => copy(r)}><Copy /> Copy message</Button>}
        {isDone ? (
          <Button size="sm" variant="ghost" onClick={() => toggle(r, false)}><Undo2 /> Undo</Button>
        ) : (
          <Button size="sm" onClick={() => toggle(r, true)}><Check /> Mark as thanked</Button>
        )}
      </div>
    </li>
  );

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 text-lg font-bold">To thank ({toThank.length})</h2>
        {toThank.length ? <Card><ul className="divide-y divide-line">{toThank.map((r) => row(r, false))}</ul></Card>
          : <p className="rounded-2xl bg-sage/60 px-4 py-5 text-sm">Everyone has been thanked. 🎉</p>}
      </section>
      {done.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-muted">Thanked ({done.length})</h2>
          <Card className="opacity-80"><ul className="divide-y divide-line">{done.map((r) => row(r, true))}</ul></Card>
        </section>
      )}
    </div>
  );
}
