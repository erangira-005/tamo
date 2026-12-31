"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, RefreshCw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Polls the SERVER for the payment status (the server asks the provider).
 * Stops after a few minutes and offers a manual check instead.
 */
export function PendingStatus({ reference, campaignSlug, campaignTitle, isDemo, isDirect = false, whatsapp = null }: {
  reference: string; campaignSlug: string; campaignTitle: string; isDemo: boolean; isDirect?: boolean;
  whatsapp?: { href: string; name: string } | null;
}) {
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

  // Direct payments wait for a person to check their phone, so poll gently.
  const maxAttempts = isDirect ? 60 : 40; // ~30 min / ~5 min
  useEffect(() => {
    if (attempts >= maxAttempts) return;
    const id = setTimeout(check, attempts === 0 ? 1500 : isDirect ? 30000 : 7000);
    return () => clearTimeout(id);
  }, [attempts, check, isDirect, maxAttempts]);

  return (
    <div className="mx-auto max-w-md px-4 py-14 text-center">
      <div className="relative mx-auto grid size-16 place-items-center rounded-full bg-warning/12 text-warning">
        <Smartphone className="size-7" />
        <Loader2 className="absolute size-16 animate-spin opacity-40" strokeWidth={1} />
      </div>
      <h1 className="mt-5 text-2xl text-primary-dark">{isDirect ? "Thank you! Waiting for the organizer" : "Waiting for confirmation"}</h1>
      <p className="mt-2 text-muted">
        {isDirect ? (
          <>The organizer of <strong className="text-ink">{campaignTitle}</strong> can now see your gift in their Impano account. It shows on the list as soon as they confirm it arrived.</>
        ) : (
          <>Your contribution to <strong className="text-ink">{campaignTitle}</strong> is being processed. If you received a prompt on your phone, approve it to finish.</>
        )}
      </p>
      {isDemo && (
        <p className="mt-4 rounded-md border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-dark">
          Demo: this simulated payment will be confirmed automatically about 20 seconds after it started.
        </p>
      )}
      <p className="mt-4 font-mono text-xs text-muted">Reference: {reference}</p>
      <p className="mt-2 text-xs text-muted" aria-live="polite">{note ?? (attempts >= maxAttempts ? "Still pending. You can check again, or come back to this page later." : "This page updates automatically.")}</p>
      {whatsapp && (
        <div className="mt-6 rounded-lg border border-line bg-paper p-4 text-left">
          <p className="text-sm font-semibold text-ink">Help it get confirmed faster</p>
          <p className="mt-1 text-sm text-muted">Send {whatsapp.name} a quick WhatsApp so they know to check their MoMo. The message is written for you.</p>
          <Button asChild size="lg" variant="leaf" className="mt-3 w-full">
            <a href={whatsapp.href} target="_blank" rel="noopener noreferrer"><MessageCircle /> Tell {whatsapp.name} on WhatsApp</a>
          </Button>
        </div>
      )}
      <div className="mt-8 flex flex-col gap-3">
        <Button size="lg" variant="secondary" onClick={() => { setAttempts(0); void check(); }} loading={checking}><RefreshCw /> Check status now</Button>
        <Button asChild size="lg" variant="ghost"><Link href={`/campaign/${campaignSlug}`}>Back to the list</Link></Button>
      </div>
      <p className="mt-6 text-xs text-muted">
        {isDirect
          ? "Keep this page's link: it turns into your receipt once the organizer confirms. If they can't find your payment, they may contact you."
          : "Pending payments are not added to the campaign total until confirmed. Don't pay twice — if you're unsure, check again later with this page."}
      </p>
    </div>
  );
}
