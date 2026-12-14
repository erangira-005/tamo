import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/utils/money";
import { formatDate } from "@/lib/utils";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import type { CampaignStatus } from "@/types";
import { CampaignModeration } from "./campaign-moderation";

export const metadata = { title: "Campaigns" };

export default async function AdminCampaignsPage() {
  const supabase = await createClient();
  const [{ data: campaigns }, { data: progress }, { data: owners }] = await Promise.all([
    supabase.from("campaigns").select("id, title, slug, status, visibility, verification_status, is_demo, target_amount, currency, owner_id, created_at").order("created_at", { ascending: false }).limit(200),
    supabase.from("campaign_progress").select("*"),
    supabase.from("profiles").select("id, full_name, email"),
  ]);
  const raised = new Map((progress ?? []).map((p) => [p.campaign_id, Number(p.raised_amount)]));
  const ownerById = new Map((owners ?? []).map((o) => [o.id, o]));
  return (
    <>
      <h1 className="text-3xl font-extrabold text-primary-dark">Campaigns</h1>
      <p className="mt-1 mb-6 text-muted">Suspend suspicious campaigns and manage verification. Every action is audit-logged and the organizer is notified.</p>
      <Card>
        <Table>
          <thead><tr><Th>Campaign</Th><Th>Organizer</Th><Th>Status</Th><Th className="text-right">Raised</Th><Th>Verification</Th><Th>Actions</Th></tr></thead>
          <tbody>
            {(campaigns ?? []).map((c) => (
              <tr key={c.id}>
                <Td>
                  <Link href={`/campaign/${c.slug}`} className="font-semibold hover:underline">{c.title}</Link>
                  <p className="text-xs text-muted">{c.visibility} · {formatDate(c.created_at)} {c.is_demo && <Badge tone="demo" className="ml-1">Demo</Badge>}</p>
                </Td>
                <Td className="text-sm">{ownerById.get(c.owner_id)?.full_name}<p className="text-xs text-muted">{ownerById.get(c.owner_id)?.email}</p></Td>
                <Td><CampaignStatusBadge status={c.status as CampaignStatus} /></Td>
                <Td className="figure text-right whitespace-nowrap">{formatMoney(raised.get(c.id) ?? 0, c.currency)}<p className="text-xs text-muted">of {formatMoney(c.target_amount, c.currency)}</p></Td>
                <Td><Badge tone={c.verification_status === "verified" ? "success" : "neutral"}>{c.verification_status}</Badge></Td>
                <Td><CampaignModeration campaignId={c.id} status={c.status as CampaignStatus} verification={c.verification_status} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
