"use client";

import { useEffect, useState, useTransition } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { confirmPayoutCode, payoutVerificationStatus, sendPayoutCode } from "@/app/dashboard/campaigns/verify-actions";

const looksComplete = (raw: string) => /^(?:\+?250|0)?7[2389]\d{7}$/.test(raw.replace(/[\s-]/g, ""));

/**
 * Proves the MoMo number belongs to the organizer: we text a 6-digit code,
 * they type it here. Shown under the number field in the list settings.
 * Renders nothing until SMS sending is set up (then it's not required).
 */
export function PayoutVerify({ number }: { number: string }) {
  const [status, setStatus] = useState<{ required: boolean; verified: boolean } | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const complete = looksComplete(number);

  useEffect(() => {
    if (!complete) return;
    let cancelled = false;
    payoutVerificationStatus(number).then((s) => { if (!cancelled) setStatus(s); }).catch(() => {});
    return () => { cancelled = true; };
  }, [number, complete]);

  if (!complete || !status?.required) return null;

  if (status.verified) {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-success">
        <ShieldCheck className="size-4" aria-hidden /> Number verified. Guests will see this.
      </p>
    );
  }

  const awaitingCode = sentTo === number;

  return (
    <div className="mt-3 rounded-md border border-line bg-paper p-3">
      <p className="text-sm">
        {awaitingCode
          ? "We texted a 6-digit code to this number. Type it here."
          : "Confirm this number is yours. We'll text it a 6-digit code. It's free and takes a minute."}
      </p>
      {awaitingCode ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Input aria-label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="w-32 text-center text-lg tracking-[0.3em]" />
          <Button type="button" size="sm" loading={pending} onClick={() => start(async () => {
            setError(null);
            const result = await confirmPayoutCode(number, code);
            if (result.ok) setStatus({ required: true, verified: true });
            else setError(result.error ?? "That didn't work.");
          })}>Confirm</Button>
          <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => { setSentTo(null); setCode(""); }}>Send a new code</Button>
        </div>
      ) : (
        <Button type="button" size="sm" className="mt-3" loading={pending} onClick={() => start(async () => {
          setError(null);
          const result = await sendPayoutCode(number);
          if (result.ok) setSentTo(number);
          else setError(result.error ?? "We couldn't send a code.");
        })}>Text me a code</Button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
