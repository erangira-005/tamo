"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { adminSetCampaignStatus, adminUpdateReport } from "../actions";

export function ReportActions({ reportId, status, campaignId, campaignStatus }: { reportId: string; status: string; campaignId: string; campaignStatus: string }) {
  const router = useRouter();
  const update = async (s: "reviewing" | "resolved" | "dismissed") => {
    const res = await adminUpdateReport(reportId, s);
    if (res.ok) { toast.success(`Report ${s}`); router.refresh(); } else toast.error(res.error ?? "Failed");
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {status === "open" && <Button size="sm" variant="secondary" onClick={() => update("reviewing")}>Start review</Button>}
      {(status === "open" || status === "reviewing") && (
        <>
          <Button size="sm" variant="secondary" onClick={() => update("resolved")}>Resolve</Button>
          <Button size="sm" variant="ghost" onClick={() => update("dismissed")}>Dismiss</Button>
        </>
      )}
      {campaignId && campaignStatus !== "suspended" && (
        <ConfirmDialog tone="danger" trigger={<Button size="sm" variant="danger">Suspend campaign</Button>} title="Suspend this campaign?"
          description="It will be hidden and stop accepting contributions." confirmLabel="Suspend"
          onConfirm={async () => {
            const res = await adminSetCampaignStatus(campaignId, "suspended", "Suspended after a report");
            if (res.ok) { await adminUpdateReport(reportId, "resolved"); toast.success("Campaign suspended"); router.refresh(); } else toast.error(res.error ?? "Failed");
          }} />
      )}
    </div>
  );
}
