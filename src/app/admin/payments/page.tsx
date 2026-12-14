import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";
import { PaymentStatusBadge } from "@/components/campaigns/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import type { PaymentStatus } from "@/types";

export const metadata = { title: "Payments" };

export default async function AdminPaymentsPage() {
  const supabase = await createClient();
  const { data: txs } = await supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <h1 className="text-3xl font-extrabold text-primary-dark">Payment records</h1>
      <p className="mt-1 mb-6 text-muted">Latest 200 transactions. Records are immutable — corrections happen through refunds, never edits.</p>
      <Card>
        <Table>
          <thead><tr><Th>Reference</Th><Th>Provider</Th><Th>Method</Th><Th className="text-right">Amount</Th><Th>Status</Th><Th>Created</Th><Th>Confirmed</Th><Th>Failure</Th></tr></thead>
          <tbody>
            {(txs ?? []).map((t) => (
              <tr key={t.id}>
                <Td className="font-mono text-xs">{t.provider_reference}</Td>
                <Td>{t.provider_name} {t.is_demo && <Badge tone="demo">Demo</Badge>}</Td>
                <Td className="text-muted">{t.payment_method}</Td>
                <Td className="figure text-right font-bold whitespace-nowrap">{formatMoney(t.amount, t.currency)}</Td>
                <Td><PaymentStatusBadge status={t.status as PaymentStatus} /></Td>
                <Td className="whitespace-nowrap text-muted">{formatDateTime(t.created_at)}</Td>
                <Td className="whitespace-nowrap text-muted">{t.confirmed_at ? formatDateTime(t.confirmed_at) : "—"}</Td>
                <Td className="max-w-48 truncate text-xs text-muted">{t.failure_reason}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
