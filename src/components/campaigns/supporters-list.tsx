import { Heart } from "lucide-react";
import type { PublicSupporter } from "@/types";
import { Avatar } from "@/components/ui/avatar";
import { formatMoney } from "@/lib/utils/money";
import { formatDate } from "@/lib/utils";

/** Names/amounts were already filtered by the database per privacy settings. */
export function SupportersList({ supporters, currency, hideMessages }: { supporters: PublicSupporter[]; currency: string; hideMessages?: boolean }) {
  if (supporters.length === 0) {
    return (
      <div className="rounded-lg bg-blush p-6 text-center text-sm text-muted">
        <Heart className="mx-auto mb-2 size-5 text-primary" aria-hidden />
        Be the first to show your support.
      </div>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {supporters.map((s, i) => (
        <li key={i} className="flex gap-3 py-4">
          <Avatar name={s.name} className="size-9 text-xs" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="font-semibold">{s.name}</p>
              {s.amount !== null && <p className="figure text-sm font-bold text-primary">{formatMoney(s.amount, currency)}</p>}
            </div>
            <p className="text-xs text-muted">{s.item_title ? `towards ${s.item_title} · ` : ""}{formatDate(s.confirmed_at)}</p>
            {s.message && !hideMessages && <p className="mt-1.5 rounded-md bg-sage/50 px-3 py-2 text-sm leading-relaxed">“{s.message}”</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
