"use client";

import { useRouter } from "next/navigation";
import { Archive, CheckCircle2, Pause, Play, Rocket, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { deleteDraft, setCampaignStatus } from "../actions";
import type { CampaignStatus } from "@/types";

export function StatusActions({ campaignId, status }: { campaignId: string; status: CampaignStatus }) {
  const router = useRouter();

  async function change(next: CampaignStatus, message: string) {
    const res = await setCampaignStatus(campaignId, next);
    if (res.ok) {
      toast.success(message);
      router.refresh();
    } else toast.error(res.error ?? "Could not update the campaign");
  }

  const actions: React.ReactNode[] = [];
  if (status === "draft") {
    actions.push(
      <ConfirmDialog key="publish" trigger={<Button className="w-full"><Rocket /> Publish</Button>} title="Publish this campaign?"
        description="It becomes visible according to its visibility setting and can start receiving contributions." confirmLabel="Publish"
        onConfirm={() => change("active", "Campaign published")} />,
      <ConfirmDialog key="delete" tone="danger" trigger={<Button variant="ghost" className="w-full text-danger"><Trash2 /> Delete draft</Button>} title="Delete this draft?"
        description="This can't be undone." confirmLabel="Delete" onConfirm={async () => {
          const res = await deleteDraft(campaignId);
          if (res.ok) { toast.success("Draft deleted"); router.push("/dashboard/campaigns"); } else toast.error(res.error ?? "Could not delete");
        }} />,
    );
  }
  if (status === "active") {
    actions.push(
      <ConfirmDialog key="pause" trigger={<Button variant="secondary" className="w-full"><Pause /> Pause contributions</Button>} title="Pause this campaign?"
        description="The page stays visible but nobody can contribute until you resume." confirmLabel="Pause" onConfirm={() => change("paused", "Campaign paused")} />,
      <ConfirmDialog key="complete" trigger={<Button variant="secondary" className="w-full"><CheckCircle2 /> Mark as completed</Button>} title="Mark as completed?"
        description="Contributions close and the page shows that the campaign has ended." confirmLabel="Complete" onConfirm={() => change("completed", "Campaign completed")} />,
    );
  }
  if (status === "paused" || status === "completed") {
    actions.push(<Button key="resume" className="w-full" onClick={() => change("active", "Campaign reopened")}><Play /> {status === "paused" ? "Resume" : "Reopen"} contributions</Button>);
  }
  if (["active", "paused", "completed"].includes(status)) {
    actions.push(
      <ConfirmDialog key="archive" tone="danger" trigger={<Button variant="ghost" className="w-full"><Archive /> Archive</Button>} title="Archive this campaign?"
        description="It will be hidden from the public and can no longer be edited. Contribution records are kept for your reports." confirmLabel="Archive"
        onConfirm={() => change("archived", "Campaign archived")} />,
    );
  }
  if (actions.length === 0) return <p className="text-sm text-muted">No actions available for a {status} campaign.</p>;
  return <div className="space-y-2">{actions}</div>;
}
