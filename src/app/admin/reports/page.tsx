import Link from "next/link";
import { Flag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ReportActions } from "./report-actions";

export const metadata = { title: "Reports" };

export default async function AdminReportsPage() {
  const supabase = await createClient();
  const { data: reports } = await supabase.from("campaign_reports").select("*, campaigns(id, title, slug, status)").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <h1 className="text-3xl font-extrabold text-primary-dark">Reported campaigns</h1>
      <p className="mt-1 mb-6 text-muted">Reports submitted by visitors.</p>
      {!reports?.length ? (
        <EmptyState icon={Flag} title="No reports" description="Nothing has been reported yet." />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    <Link href={`/campaign/${r.campaigns?.slug}`} className="hover:underline">{r.campaigns?.title}</Link>
                    <Badge tone="danger" className="ml-2">{r.reason}</Badge>
                    <Badge className="ml-1">{r.status}</Badge>
                  </p>
                  <p className="mt-1 text-xs text-muted">{formatDateTime(r.created_at)}{r.reporter_contact ? ` · contact: ${r.reporter_contact}` : ""}</p>
                  {r.description && <p className="mt-2 max-w-2xl text-sm">{r.description}</p>}
                </div>
                <ReportActions reportId={r.id} status={r.status} campaignId={r.campaigns?.id ?? ""} campaignStatus={r.campaigns?.status ?? ""} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
