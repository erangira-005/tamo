"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Polls the SERVER for the payment status (the server asks the provider).
 * Stops after a few minutes and offers a manual check instead.
 */
export function PendingStatus({ reference, campaignSlug, campaignTitle, isDemo }: { reference: string; campaignSlug: string; campaignTitle: string; isDemo: boolean }) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [note, setNote] = useState<string>();
  const done = useRef(false);

  const check = useCallback(async () => {
    if (done.current) return;
    setChecking(true);
    try {
      const res = await fetch(`/api/payments/status?ref=${encodeURIComponent(reference)}`, { cache: "no-store" });
      const body = await res.json();
      if (body.status === "successful" || body.status === "failed") {
        done.current = true;
        router.replace(`/payment/${body.status === "successful" ? "success" : "failed"}?ref=${reference}`);
        return;
      }
      setNote(res.ok ? undefined : body.error);
    } catch {
      setNote("Connection problem — we'll keep trying.");
    } finally {
      setChecking(false);
      setAttempts((a) => a + 1);
    }
  }, [reference, router]);

  useEffect(() => {
    if (attempts >= 40) return; // ~5 minutes
    const id = setTimeout(check, attempts === 0 ? 1500 : 7000);
    return () => clearTimeout(id);
  }, [attempts, check]);

  return (
    <div className="mx-auto max-w-md px-4 py-14 text-center">
      <div className="relative mx-auto grid size-16 place-items-center rounded-full bg-warning/12 text-warning">
        <Smartphone className="size-7" />
        <Loader2 className="absolute size-16 animate-spin opacity-40" strokeWidth={1} />
      </div>
      <h1 className="mt-5 text-2xl font-extrabold text-primary-dark">Waiting for confirmation</h1>
      <p className="mt-2 text-muted">
        Your contribution to <strong className="text-ink">{campaignTitle}</strong> is being processed. If you received a prompt on your phone, approve it to finish.
      </p>
      {isDemo && (
        <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-dark">
          Demo: this simulated payment will be confirmed automatically about 20 seconds after it started.
        </p>
      )}
      <p className="mt-4 font-mono text-xs text-muted">Reference: {reference}</p>
      <p className="mt-2 text-xs text-muted" aria-live="polite">{note ?? (attempts >= 40 ? "Still pending. You can check again, or come back to this page later." : "This page updates automatically.")}</p>
      <div className="mt-8 flex flex-col gap-3">
        <Button size="lg" variant="secondary" onClick={() => { setAttempts(0); void check(); }} loading={checking}><RefreshCw /> Check status now</Button>
        <Button asChild size="lg" variant="ghost"><Link href={`/campaign/${campaignSlug}`}>Return to campaign</Link></Button>
      </div>
      <p className="mt-6 text-xs text-muted">Pending payments are not added to the campaign total until confirmed. Don&apos;t pay twice — if you&apos;re unsure, check again later with this page.</p>
    </div>
  );
}
