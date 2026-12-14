"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { reportCampaign } from "./actions";

export function ReportDialog({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();

  async function submit(form: FormData) {
    setBusy(true);
    setError(undefined);
    const res = await reportCampaign({
      slug,
      reason: String(form.get("reason")) as "fraud",
      description: String(form.get("description") ?? ""),
      contact: String(form.get("contact") ?? ""),
    });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setOpen(false);
      setReason("");
    } else setError(res.message);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-danger"><Flag className="size-3.5" /> Report this campaign</button>
      </DialogTrigger>
      <DialogContent title="Report this campaign" description="Tell us what is wrong. Reports are reviewed by the Tamo team.">
        <form action={submit} className="space-y-4">
          <Field label="Reason" htmlFor="reason" error={error}>
            <NativeSelect id="reason" name="reason" required value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="" disabled>Choose a reason</option>
              <option value="fraud">Fraud or scam</option>
              <option value="misleading">Misleading information</option>
              <option value="impersonation">Pretending to be someone else</option>
              <option value="inappropriate">Inappropriate content</option>
              <option value="other">Something else</option>
            </NativeSelect>
          </Field>
          <Field label="Details" htmlFor="description" optional>
            <Textarea id="description" name="description" maxLength={2000} />
          </Field>
          <Field label="Your email or phone" htmlFor="contact" optional hint="Only if you'd like us to follow up.">
            <Input id="contact" name="contact" maxLength={254} />
          </Field>
          <Button type="submit" variant="danger" className="w-full" loading={busy} disabled={!reason}>Send report</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
