"use client";

import { useRouter } from "next/navigation";
import { Ban, BadgeCheck, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import type { CampaignStatus } from "@/types";
import { adminSetCampaignStatus, adminSetVerification } from "../actions";

export function CampaignModeration({ campaignId, status, verification }: { campaignId: string; status: CampaignStatus; verification: string }) {
  const router = useRouter();
  const done = (res: { ok: boolean; error?: string }, msg: string) => {
    if (res.ok) { toast.success(msg); router.refresh(); } else toast.error(res.error ?? "Failed");
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {status === "suspended" ? (
        <ConfirmDialog trigger={<Button size="sm" variant="secondary"><RotateCcw /> Reinstate</Button>} title="Reinstate campaign?"
          description="It becomes paused. The organizer can resume it." confirmLabel="Reinstate"
          onConfirm={async () => done(await adminSetCampaignStatus(campaignId, "paused", "Reinstated after review"), "Campaign reinstated (paused)")} />
      ) : (
        <ConfirmDialog tone="danger" trigger={<Button size="sm" variant="ghost" className="text-danger"><Ban /> Suspend</Button>} title="Suspend this campaign?"
          description="It will be hidden from the public, stop accepting contributions, and the organizer can't edit it." confirmLabel="Suspend"
          onConfirm={async () => done(await adminSetCampaignStatus(campaignId, "suspended", "Suspended by moderation"), "Campaign suspended")} />
      )}
      {verification !== "verified" ? (
        <Button size="sm" variant="ghost" onClick={async () => done(await adminSetVerification(campaignId, "verified"), "Marked verified")}><BadgeCheck /> Verify</Button>
      ) : (
        <Button size="sm" variant="ghost" onClick={async () => done(await adminSetVerification(campaignId, "unverified"), "Verification removed")}>Unverify</Button>
      )}
    </div>
  );
}
