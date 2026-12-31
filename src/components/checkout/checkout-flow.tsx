"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CircleDashed, CreditCard, FlaskConical, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { SwitchRow } from "@/components/ui/switch";
import { SmartImage } from "@/components/ui/smart-image";
import { site } from "@/config/site";
import { paymentMethodLabels } from "@/lib/campaign-labels";
import { cn } from "@/lib/utils";
import { formatMoney, parseAmount } from "@/lib/utils/money";
import { RWANDA_PHONE, checkoutSchema } from "@/lib/validations/checkout";
import type { CampaignType, ItemType, PaymentMethod } from "@/types";

interface CheckoutCampaign {
  slug: string;
  title: string;
  currency: string;
  campaign_type: CampaignType;
  cover_image_url: string | null;
  organizerName: string | null;
  items: { id: string; title: string; item_type: ItemType; remaining: number; funded: boolean }[];
}

type Step = "amount" | "destination" | "details" | "method" | "review";
type DemoOutcome = "successful" | "failed" | "pending";

const methodIcons: Record<PaymentMethod, typeof Smartphone> = { mtn_momo: Smartphone, airtel_money: Smartphone, card: CreditCard };

export interface CampaignPayout {
  method: "mtn_momo" | "airtel_money";
  number: string; // +2507XXXXXXXX
  name: string;
  /** The organizer proved this number is theirs with an SMS code. */
  verified?: boolean;
}

/** +250781234567 -> 078 123 4567 */
function displayPhone(e164: string) {
  const local = e164.replace(/^\+250/, "0");
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

export function CheckoutFlow({ campaign, initialItemId, initialAmount, demoMode, payout = null }: {
  campaign: CheckoutCampaign;
  initialItemId: string | null;
  initialAmount: number | null;
  demoMode: boolean;
  /** Direct mode: the organizer's own number that guests send money to. */
  payout?: CampaignPayout | null;
}) {
  const router = useRouter();
  const selectableItems = campaign.items.filter((i) => !i.funded);
  const validInitialItem = selectableItems.some((i) => i.id === initialItemId) ? initialItemId : null;

  // Personal goals have no breakdown, so the destination step is skipped.
  const steps: Step[] = campaign.items.length > 0 ? ["amount", "destination", "details", "method", "review"] : ["amount", "details", "method", "review"];
  const [step, setStep] = useState<Step>("amount");
  const [amountText, setAmountText] = useState(initialAmount && initialAmount > 0 ? String(initialAmount) : "");
  const [itemId, setItemId] = useState<string | null>(validInitialItem);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("mtn_momo");
  const [demoOutcome, setDemoOutcome] = useState<DemoOutcome>("successful");
  const direct = Boolean(payout);
  const [sentConfirmed, setSentConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const availableMethods = (Object.keys(paymentMethodLabels) as PaymentMethod[]).filter((m) => !direct || m !== "card");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string>();

  const amount = parseAmount(amountText);
  const selectedItem = campaign.items.find((i) => i.id === itemId) ?? null;
  const maxForItem = selectedItem?.item_type === "wishlist_item" ? selectedItem.remaining : null;

  // One idempotency key per distinct payment. Retrying the same payment
  // (double tap, flaky network) reuses it, so nobody is charged twice.
  // The key is tied to what is being paid; change the payment and you get a new key.
  const idempotencyKeys = useRef(new Map<string, string>());
  function idempotencyKeyFor(fingerprint: string) {
    let key = idempotencyKeys.current.get(fingerprint);
    if (!key) {
      key = crypto.randomUUID();
      idempotencyKeys.current.set(fingerprint, key);
    }
    return key;
  }

  const stepIndex = steps.indexOf(step);
  const money = (n: number) => formatMoney(n, campaign.currency);

  function validateStep(current: Step): boolean {
    const e: Record<string, string> = {};
    if (current === "amount" || current === "destination" || current === "review") {
      if (!amount) e.amount = "Enter an amount";
      else if (amount < site.contribution.min) e.amount = `The minimum is ${money(site.contribution.min)}`;
      else if (amount > site.contribution.max) e.amount = `The maximum is ${money(site.contribution.max)}`;
      else if (maxForItem !== null && amount > maxForItem) e.amount = `${selectedItem?.title} only needs ${money(maxForItem)} more`;
    }
    if (current === "details" || current === "review") {
      if (name.trim().length < 2) e.name = "Enter your name";
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Enter a valid email";
    }
    if (current === "method" || current === "review") {
      if (paymentMethodLabels[method].needsPhone && !RWANDA_PHONE.test(phone.replace(/[\s-]/g, ""))) {
        e.phone = "Enter a Rwandan mobile number, e.g. 078 123 4567";
      }
    }
    setErrors(e);
    if (Object.keys(e).length > 0 && current === "review") {
      // Jump back to the first step with a problem.
      if (e.amount) setStep("amount");
      else if (e.name || e.email) setStep("details");
      else if (e.phone) setStep("method");
    }
    return Object.keys(e).length === 0;
  }

  function next() {
    if (!validateStep(step)) return;
    setStep(steps[Math.min(stepIndex + 1, steps.length - 1)]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function back() {
    setErrors({});
    setStep(steps[Math.max(stepIndex - 1, 0)]);
  }

  async function submit() {
    setServerError(undefined);
    if (!validateStep("review")) return;
    if (direct && !sentConfirmed) {
      setServerError(`Please send the money first, then tick the box to confirm you sent it.`);
      return;
    }
    const payload = {
      slug: campaign.slug,
      campaign_item_id: itemId,
      amount,
      contributor_name: name,
      contributor_email: email,
      contributor_phone: paymentMethodLabels[method].needsPhone ? phone : "",
      message,
      is_anonymous: anonymous,
      payment_method: method,
      idempotency_key: idempotencyKeyFor([amount, itemId, method, phone, name, anonymous, demoOutcome].join("|")),
      demo_outcome: demoMode && !direct ? demoOutcome : undefined,
    };
    const parsed = checkoutSchema.safeParse(payload);
    if (!parsed.success) {
      setServerError(parsed.error.issues[0]?.message ?? "Please check your details");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(body.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }
      // Where we go depends ONLY on what the server confirmed.
      const page = body.status === "successful" ? "success" : body.status === "failed" ? "failed" : "pending";
      router.push(`/payment/${page}?ref=${encodeURIComponent(body.reference)}`);
    } catch {
      setServerError("We couldn't reach the server. Check your connection and try again — you won't be charged twice.");
      setSubmitting(false);
    }
  }

  const destinationLabel = selectedItem ? selectedItem.title : campaign.campaign_type === "personal_goal" ? "The goal" : "The whole list";
  const summary = useMemo(
    () => [
      { label: "Amount", value: amount ? money(amount) : "—" },
      { label: "Towards", value: destinationLabel },
      { label: "Name shown", value: anonymous ? "Anonymous" : name || "—" },
      { label: direct ? "Sending from" : "Payment", value: paymentMethodLabels[method].label + (paymentMethodLabels[method].needsPhone && phone ? ` · ${phone}` : "") },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [amount, destinationLabel, anonymous, name, method, phone, direct],
  );

  return (
    <div className="mt-5">
      {/* Campaign header */}
      <div className="flex items-center gap-3">
        <SmartImage src={campaign.cover_image_url} alt="" kind={campaign.campaign_type} className="size-14 shrink-0 rounded-md" />
        <div className="min-w-0">
          <p className="text-xs text-muted">You&apos;re contributing to</p>
          <h1 className="truncate text-lg font-bold">{campaign.title}</h1>
        </div>
      </div>

      {/* Progress indicator */}
      <ol className="mt-6 flex gap-1.5" aria-label="Checkout progress">
        {steps.map((s, i) => (
          <li key={s} className={cn("h-1.5 flex-1 rounded-full", i <= stepIndex ? "bg-primary" : "bg-line")}>
            <span className="sr-only">Step {i + 1} {i === stepIndex ? "(current)" : ""}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs font-medium text-muted">Step {stepIndex + 1} of {steps.length}</p>

      <div className="mt-4 rounded-[var(--radius-card)] border border-line bg-paper p-5 shadow-[var(--shadow-soft)] sm:p-7">
        {step === "amount" && (
          <div>
            <h2 className="text-xl font-bold">How much would you like to give?</h2>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {site.contribution.suggestedAmounts.map((a) => (
                <button key={a} type="button" onClick={() => setAmountText(String(a))}
                  className={cn("figure h-14 rounded-lg border text-base font-bold transition-colors",
                    amount === a ? "border-primary bg-primary text-paper" : "border-line bg-cream/50 hover:border-primary/50")}>
                  {money(a)}
                </button>
              ))}
            </div>
            <Field label="Or enter your own amount" htmlFor="amount" error={errors.amount} className="mt-5"
              hint={maxForItem !== null ? `${selectedItem?.title} needs ${money(maxForItem)} more` : undefined}>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold text-muted">{campaign.currency}</span>
                <Input id="amount" inputMode="numeric" autoComplete="off" value={amountText} placeholder="25,000"
                  onChange={(e) => setAmountText(e.target.value.replace(/[^\d,\s]/g, ""))}
                  aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? "amount-error" : undefined}
                  className="figure pl-14 text-lg font-bold" />
              </div>
            </Field>
          </div>
        )}

        {step === "destination" && (
          <div>
            <h2 className="text-xl font-bold">What would you like to support?</h2>
            <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Contribution destination">
              <DestinationOption selected={itemId === null} onSelect={() => setItemId(null)} title="The whole list" subtitle="The organizer decides where it's needed most" />
              {selectableItems.map((item) => (
                <DestinationOption key={item.id} selected={itemId === item.id} onSelect={() => setItemId(item.id)} title={item.title}
                  subtitle={item.item_type === "wishlist_item" ? `${money(item.remaining)} still needed` : "Budget category"} />
              ))}
            </div>
            {errors.amount && <p role="alert" className="mt-3 text-sm text-danger">{errors.amount}</p>}
          </div>
        )}

        {step === "details" && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">Your details</h2>
            <Field label="Your name" htmlFor="name" error={errors.name}>
              <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-invalid={Boolean(errors.name)} />
            </Field>
            <Field label="Email" htmlFor="email" optional error={errors.email} hint="For your receipt. Never shown publicly.">
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} />
            </Field>
            <Field label="Message for the organizer" htmlFor="message" optional hint={`${message.length}/500`}>
              <Textarea id="message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} placeholder="Congratulations! Wishing you…" />
            </Field>
            <div className="rounded-lg bg-cream/60 px-4">
              <SwitchRow id="anonymous" label="Contribute anonymously" description="Your name won't appear on the public page. The organizer can still see it." checked={anonymous} onCheckedChange={setAnonymous} />
            </div>
          </div>
        )}

        {step === "method" && (
          <div>
            <h2 className="text-xl font-bold">How would you like to pay?</h2>
            <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Payment method">
              {availableMethods.map((m) => {
                const Icon = methodIcons[m];
                return (
                  <DestinationOption key={m} selected={method === m} onSelect={() => setMethod(m)} title={paymentMethodLabels[m].label}
                    subtitle={m === "card" ? "Through an approved card processor" : direct ? "You'll send it yourself from your phone" : "Approve the prompt on your phone"} icon={<Icon className="size-5 text-primary" />} />
                );
              })}
            </div>
            {paymentMethodLabels[method].needsPhone && (
              <Field label={`${paymentMethodLabels[method].short} number`} htmlFor="phone" error={errors.phone} className="mt-5" hint={direct ? `The number you'll send from. ${payout?.name ?? "The organizer"} will see it, to match your payment.` : "The number that will receive the payment prompt."}>
                <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="078 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={Boolean(errors.phone)} />
              </Field>
            )}
            {method === "card" && (
              <p className="mt-4 rounded-md bg-sage/60 px-4 py-3 text-sm text-muted">Card details are entered on the payment provider&apos;s secure page. Impano never sees or stores card numbers.</p>
            )}
          </div>
        )}

        {step === "review" && (
          <div>
            <h2 className="text-xl font-bold">{direct ? "Send your contribution" : "Review your contribution"}</h2>
            <dl className="mt-5 divide-y divide-line rounded-lg border border-line">
              {summary.map((row) => (
                <div key={row.label} className="flex justify-between gap-4 px-4 py-3 text-sm">
                  <dt className="text-muted">{row.label}</dt>
                  <dd className="text-right font-semibold">{row.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex items-baseline justify-between px-1">
              <span className="font-semibold">Total</span>
              <span className="figure text-2xl text-primary">{amount ? money(amount) : "—"}</span>
            </div>

            {direct && payout && (
              <div className="mt-6 rounded-lg border-2 border-primary/30 bg-primary/[0.04] p-5">
                <p className="text-sm font-semibold">
                  Send <span className="figure text-primary">{amount ? money(amount) : ""}</span> with {paymentMethodLabels[payout.method].short} to:
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md bg-paper px-4 py-3">
                  <div>
                    <p className="figure text-2xl font-bold tracking-wide">{displayPhone(payout.number)}</p>
                    <p className="text-sm text-muted">{payout.name}</p>
                    {payout.verified && (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-success"><ShieldCheck className="size-3.5" aria-hidden /> Number verified by Impano</p>
                    )}
                  </div>
                  <Button type="button" size="sm" variant="secondary" onClick={async () => {
                    try { await navigator.clipboard.writeText(payout.number.replace(/^\+250/, "0")); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* long-press to copy */ }
                  }}>{copied ? "Copied" : "Copy number"}</Button>
                </div>
                <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-ink/85">
                  <li>Open your mobile money and send <strong>{amount ? money(amount) : ""}</strong> to the number above.</li>
                  <li>Before you confirm, MoMo shows who receives the money. It must say <strong>{payout.name}</strong>. <span className="font-semibold text-danger">If it shows a different name, cancel and don&apos;t send.</span></li>
                  <li>Come back here and tick the box below.</li>
                </ol>
                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-md bg-paper px-4 py-3 text-sm font-semibold">
                  <input type="checkbox" checked={sentConfirmed} onChange={(e) => setSentConfirmed(e.target.checked)} className="mt-0.5 size-5 accent-[var(--brand-primary)]" />
                  I&apos;ve sent {amount ? money(amount) : "the money"} to {payout.name}
                </label>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  The money goes straight to {payout.name}; Impano never holds it. Your contribution shows on the page once they confirm they received it.
                </p>
              </div>
            )}

            {demoMode && !direct && (
              <fieldset className="mt-6 rounded-lg border-2 border-dashed border-gold/60 bg-gold/10 p-4">
                <legend className="flex items-center gap-1.5 px-1 text-xs font-bold tracking-wider text-gold-dark uppercase">
                  <FlaskConical className="size-3.5" /> Demo mode — choose a simulated result
                </legend>
                <p className="mb-3 text-xs text-gold-dark">No real payment will be made. Pick what the demo provider should do:</p>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Simulated payment result">
                  {([
                    { v: "successful", label: "Success", Icon: CheckCircle2 },
                    { v: "pending", label: "Pending", Icon: CircleDashed },
                    { v: "failed", label: "Failure", Icon: XCircle },
                  ] as const).map(({ v, label, Icon }) => (
                    <button key={v} type="button" role="radio" aria-checked={demoOutcome === v} onClick={() => setDemoOutcome(v)}
                      className={cn("flex flex-col items-center gap-1 rounded-md border px-2 py-3 text-xs font-semibold transition-colors",
                        demoOutcome === v ? "border-primary bg-paper text-primary" : "border-transparent bg-paper/50 text-muted")}>
                      <Icon className="size-5" /> {label}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {serverError && <p role="alert" className="mt-4 rounded-md bg-danger/10 px-4 py-3 text-sm text-danger">{serverError}</p>}
            <p className="mt-4 text-xs leading-relaxed text-muted">
              By continuing you agree to the <Link href="/terms" className="underline">Terms</Link>. {direct ? "Only send money to people you know and trust." : "Your contribution is only counted once the payment is confirmed."}
            </p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="mt-5 flex gap-3">
        {stepIndex > 0 && (
          <Button variant="secondary" size="lg" onClick={back} disabled={submitting}><ArrowLeft /> Back</Button>
        )}
        {step !== "review" ? (
          <Button size="lg" className="flex-1" onClick={next}>Continue <ArrowRight /></Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={submit} loading={submitting}>
            {submitting ? "Processing…" : direct ? "I've sent it" : `${demoMode ? "Simulate payment" : "Pay"} ${amount ? money(amount) : ""}`}
          </Button>
        )}
      </div>
    </div>
  );
}

function DestinationOption({ selected, onSelect, title, subtitle, icon }: { selected: boolean; onSelect: () => void; title: string; subtitle: string; icon?: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onSelect}
      className={cn("flex w-full items-center gap-3 rounded-lg border p-4 text-left transition-colors",
        selected ? "border-primary bg-primary/[0.04] ring-1 ring-primary" : "border-line hover:border-primary/40")}>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{subtitle}</span>
      </span>
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", selected ? "border-primary bg-primary text-paper" : "border-line")}>
        {selected && <Check className="size-3" strokeWidth={3} />}
      </span>
    </button>
  );
}
