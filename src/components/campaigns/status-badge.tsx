import { Badge } from "@/components/ui/badge";
import { paymentStatusLabels, statusLabels } from "@/lib/campaign-labels";
import type { CampaignStatus, PaymentStatus } from "@/types";

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const s = statusLabels[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const s = paymentStatusLabels[status];
  return <Badge tone={s.tone}><span className="size-1.5 rounded-full bg-current" aria-hidden />{s.label}</Badge>;
}
