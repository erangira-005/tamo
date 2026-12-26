"use client";

import { useMemo, useState } from "react";
import { ArrowDownUp, Download, HandCoins, Search } from "lucide-react";
import type { ContributionRow } from "@/lib/data/dashboard";
import { PaymentStatusBadge } from "@/components/campaigns/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { paymentMethodLabels, paymentStatusLabels } from "@/lib/campaign-labels";
import { formatDateTime } from "@/lib/utils";
import { toCsv } from "@/lib/utils/csv";
import { formatMoney } from "@/lib/utils/money";
import { sumConfirmed } from "@/lib/utils/progress";
import type { PaymentMethod } from "@/types";

type SortKey = "date" | "amount";

export function ContributionsTable({ rows, campaigns, initialCampaign, initialStatus }: {
  rows: ContributionRow[]; campaigns: { id: string; title: string }[]; initialCampaign: string; initialStatus?: string;
}) {
  const [query, setQuery] = useState("");
  const [campaign, setCampaign] = useState(campaigns.some((c) => c.id === initialCampaign) ? initialCampaign : "all");
  const [status, setStatus] = useState(initialStatus && initialStatus in paymentStatusLabels ? initialStatus : "all");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const [selected, setSelected] = useState<ContributionRow | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) =>
      (campaign === "all" || r.campaign_id === campaign) &&
      (status === "all" || r.status === status) &&
      (!q || r.contributor_name.toLowerCase().includes(q) || (r.reference ?? "").toLowerCase().includes(q) || (r.message ?? "").toLowerCase().includes(q)));
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => factor * (sort.key === "amount" ? a.amount - b.amount : a.created_at.localeCompare(b.created_at)));
  }, [rows, query, campaign, status, sort]);

  const toggleSort = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key && s.dir === "desc" ? "asc" : "desc" }));

  function exportCsv() {
    const csv = toCsv(
      ["Date", "Contributor", "Shown publicly as", "Campaign", "Category / item", "Amount", "Currency", "Status", "Payment method", "Reference", "Message", "Demo"],
      filtered.map((r) => [
        r.created_at, r.contributor_name, r.is_anonymous ? "Anonymous" : r.contributor_name, r.campaign_title, r.item_title ?? "Overall",
        r.amount, r.currency, r.status, r.payment_method ?? "", r.reference ?? "", r.message ?? "", r.is_demo ? "yes" : "no",
      ]),
    );
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tamo-contributions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (rows.length === 0) {
    return <EmptyState icon={HandCoins} title="No contributions yet" description="When people contribute to your campaigns, every payment will be listed here." />;
  }

  const confirmedTotal = sumConfirmed(filtered);

  return (
    <>
      <div className="mb-4 grid gap-3 md:grid-cols-[1fr_200px_160px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="c-search" className="sr-only">Search contributions</label>
          <Input id="c-search" placeholder="Search name, message or reference" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
        </div>
        <NativeSelect aria-label="Filter by campaign" value={campaign} onChange={(e) => setCampaign(e.target.value)}>
          <option value="all">All campaigns</option>
          {campaigns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          {Object.entries(paymentStatusLabels).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
        </NativeSelect>
        <Button variant="secondary" onClick={exportCsv} className="h-12" disabled={filtered.length === 0}><Download /> Export CSV</Button>
      </div>
      <p className="mb-4 text-sm text-muted">
        {filtered.length} result{filtered.length === 1 ? "" : "s"} · Confirmed total <strong className="figure text-ink">{formatMoney(confirmedTotal)}</strong>
      </p>

      <Card>
        {filtered.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted">No contributions match these filters.</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Contributor</Th><Th>Campaign</Th><Th>Towards</Th>
                <Th className="text-right"><button onClick={() => toggleSort("amount")} className="inline-flex items-center gap-1 uppercase">Amount <ArrowDownUp className="size-3" /></button></Th>
                <Th>Reference</Th><Th>Status</Th>
                <Th><button onClick={() => toggleSort("date")} className="inline-flex items-center gap-1 uppercase">Date <ArrowDownUp className="size-3" /></button></Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="cursor-pointer hover:bg-cream/50" onClick={() => setSelected(r)}>
                  <Td className="font-semibold whitespace-nowrap">
                    <button className="text-left hover:underline" onClick={() => setSelected(r)}>{r.contributor_name}</button>
                    {r.is_anonymous && <Badge className="ml-1.5">Anonymous</Badge>}
                  </Td>
                  <Td className="max-w-44 truncate text-muted">{r.campaign_title}</Td>
                  <Td className="max-w-36 truncate text-muted">{r.item_title ?? "Overall"}</Td>
                  <Td className="figure text-right font-bold whitespace-nowrap">{formatMoney(r.amount, r.currency)}</Td>
                  <Td className="font-mono text-xs text-muted">{r.reference}</Td>
                  <Td><div className="flex gap-1"><PaymentStatusBadge status={r.status} />{r.is_demo && <Badge tone="demo">Demo</Badge>}</div></Td>
                  <Td className="whitespace-nowrap text-muted">{formatDateTime(r.created_at)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        {selected && (
          <DialogContent title="Contribution details">
            <p className="figure text-3xl font-extrabold text-primary">{formatMoney(selected.amount, selected.currency)}</p>
            <div className="mt-2 flex gap-1.5"><PaymentStatusBadge status={selected.status} />{selected.is_demo && <Badge tone="demo">Demo payment</Badge>}</div>
            <dl className="mt-5 space-y-2.5 text-sm">
              {[
                ["Contributor", selected.contributor_name],
                ["Shown publicly as", selected.is_anonymous ? "Anonymous" : selected.contributor_name],
                ["Campaign", selected.campaign_title],
                ["Towards", selected.item_title ?? "Overall campaign"],
                ...(selected.is_direct ? [["Paid", "Directly to you"], ["Sent from", selected.sender_phone?.replace(/^\+250/, "0") ?? "—"]] : []),
                ["Payment method", selected.payment_method ? paymentMethodLabels[selected.payment_method as PaymentMethod]?.label ?? selected.payment_method : "—"],
                ["Reference", selected.reference ?? "—"],
                ["Started", formatDateTime(selected.created_at)],
                ["Confirmed", selected.confirmed_at ? formatDateTime(selected.confirmed_at) : "—"],
                ...(selected.failure_reason ? [["Failure reason", selected.failure_reason]] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
              ))}
            </dl>
            {selected.message && <p className="mt-5 rounded-xl bg-sage/60 px-4 py-3 text-sm">“{selected.message}”</p>}
            <p className="mt-5 text-xs text-muted">Payment records can&apos;t be edited or deleted. Contact details are only shown for payments sent directly to you, to match them.</p>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
