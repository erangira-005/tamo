"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Gift } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { readGivenGifts, type RememberedGift } from "@/components/campaigns/remember-gift";
import { formatDate } from "@/lib/utils";

export function GivenList() {
  const [gifts, setGifts] = useState<RememberedGift[] | null>(null);
  // Reading browser storage has to wait until the page is in the browser.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setGifts(readGivenGifts()), []);
  if (gifts === null) return null;
  if (gifts.length === 0) {
    return (
      <EmptyState className="mt-8" icon={Gift} title="Nothing here yet" description="When you give from this phone, your receipts will be listed here."
        action={<Button asChild variant="secondary"><Link href="/explore">Find a list</Link></Button>} />
    );
  }
  return (
    <ul className="mt-8 divide-y divide-line border-y border-line">
      {gifts.map((g) => (
        <li key={g.reference} className="flex items-center justify-between gap-4 py-4">
          <div className="min-w-0">
            <p className="serif truncate text-lg">{g.title}</p>
            <p className="text-sm text-muted">{formatDate(g.at)} · <span className="font-mono text-xs">{g.reference}</span></p>
          </div>
          <Button asChild size="sm" variant="secondary"><Link href={`/payment/success?ref=${g.reference}`}>Receipt</Link></Button>
        </li>
      ))}
    </ul>
  );
}
