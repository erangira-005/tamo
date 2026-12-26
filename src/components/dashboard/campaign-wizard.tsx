"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SwitchRow } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { SmartImage } from "@/components/ui/smart-image";
import { Badge } from "@/components/ui/badge";
import { FundingSummary } from "@/components/campaigns/funding-summary";
import { ImageUpload } from "./image-upload";
import { saveCampaign } from "@/app/dashboard/campaigns/actions";
import { campaignTypes, categoryLabel, eventCategories, visibilityLabels } from "@/lib/campaign-labels";
import { campaignBasicsSchema, campaignFormSchema, campaignSettingsSchema, computeCampaignTarget, fieldErrors } from "@/lib/validations/campaign";
import { cn } from "@/lib/utils";
import { isDirectPayments } from "@/config/site";
import { formatMoney, parseAmount } from "@/lib/utils/money";
import type { CampaignType, Visibility } from "@/types";

export interface WizardItem {
  key: string; // stable React key
  id?: string; // database id when editing
  title: string;
  description: string;
  target: string;
  image_url: string | null;
  external_product_url: string;
  raised?: number;
}

export interface WizardValues {
  campaign_type: CampaignType | null;
  title: string;
  description: string;
  event_category: string;
  cover_image_url: string | null;
  event_date: string;
  location: string;
  target: string;
  items: WizardItem[];
  visibility: Visibility;
  show_contributor_names: boolean;
  show_contribution_amounts: boolean;
  thank_you_message: string;
  deadline: string;
  payout_method: "mtn_momo" | "airtel_money";
  payout_number: string;
  payout_name: string;
}

const STEPS = ["Type", "Details", "Goals", "Settings", "Preview"] as const;

const starterItems: Record<CampaignType, { title: string; target: string }[]> = {
  event: [
    { title: "Venue", target: "" },
    { title: "Catering", target: "" },
    { title: "Decoration", target: "" },
  ],
  wishlist: [{ title: "", target: "" }],
  personal_goal: [],
};

const newKey = () => Math.random().toString(36).slice(2);

/**
 * The 5-step create/edit flow. Each step is validated before moving on;
 * the server validates everything again when saving.
 */
export function CampaignWizard({ userId, initial, campaignId, isPublished }: {
  userId: string;
  initial?: WizardValues;
  campaignId?: string;
  isPublished?: boolean;
}) {
  const router = useRouter();
  const editing = Boolean(campaignId);
  const [step, setStep] = useState(editing ? 1 : 0);
  const [v, setV] = useState<WizardValues>(
    initial ?? {
      campaign_type: null, title: "", description: "", event_category: "", cover_image_url: null, event_date: "", location: "",
      target: "", items: [], visibility: "public", show_contributor_names: true, show_contribution_amounts: true, thank_you_message: "", deadline: "",
      payout_method: "mtn_momo", payout_number: "", payout_name: "",
    },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);

  const set = <K extends keyof WizardValues>(key: K, value: WizardValues[K]) => setV((prev) => ({ ...prev, [key]: value }));
  const setItem = (key: string, patch: Partial<WizardItem>) => setV((prev) => ({ ...prev, items: prev.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }));
  const type = v.campaign_type;

  function toPayload(publish: boolean) {
    return {
      campaign_type: type ?? "event",
      title: v.title,
      description: v.description,
      event_category: v.event_category,
      cover_image_url: v.cover_image_url ?? "",
      event_date: v.event_date,
      location: v.location,
      target_amount: parseAmount(v.target) ?? undefined,
      items: v.items.map((i) => ({
        id: i.id, title: i.title, description: i.description, target_amount: parseAmount(i.target) ?? 0,
        image_url: i.image_url ?? "", external_product_url: i.external_product_url,
      })),
      visibility: v.visibility,
      show_contributor_names: v.show_contributor_names,
      show_contribution_amounts: v.show_contribution_amounts,
      thank_you_message: v.thank_you_message,
      // datetime-local has no timezone; convert in the browser so the
      // deadline means the contributor's local time, not the server's.
      deadline: v.deadline ? new Date(v.deadline).toISOString() : "",
      payout_method: v.payout_number ? v.payout_method : undefined,
      payout_number: v.payout_number,
      payout_name: v.payout_name,
      publish,
    };
  }

  const computedTarget = type
    ? computeCampaignTarget({
        campaign_type: type,
        target_amount: parseAmount(v.target) ?? undefined,
        items: v.items.map((i) => ({ target_amount: parseAmount(i.target) ?? 0 })) as never,
      })
    : 0;

  function validate(current: number): boolean {
    let errs: Record<string, string> = {};
    if (current === 0 && !type) errs.campaign_type = "Choose a campaign type";
    if (current === 1) {
      const r = campaignBasicsSchema.safeParse(toPayload(false));
      if (!r.success) errs = fieldErrors(r.error);
    }
    if (current === 2) {
      const r = campaignFormSchema.safeParse(toPayload(false));
      if (!r.success) errs = Object.fromEntries(Object.entries(fieldErrors(r.error)).filter(([k]) => k.startsWith("items") || k === "target_amount"));
      v.items.forEach((item, idx) => {
        if (!parseAmount(item.target)) errs[`items.${idx}.target_amount`] = "Enter a price/amount";
      });
    }
    if (current === 3) {
      const r = campaignSettingsSchema.safeParse(toPayload(false));
      if (!r.success) errs = fieldErrors(r.error);
      if (isDirectPayments && v.visibility !== "private") {
        if (!v.payout_number.trim()) errs.payout_number = "Guests need a number to send contributions to";
        if (v.payout_name.trim().length < 2) errs.payout_name = "Enter the name registered on this number";
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function goNext() {
    if (!validate(step)) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(publish: boolean) {
    for (const s of [1, 2, 3]) {
      if (!validate(s)) {
        setStep(s);
        toast.error("Please fix the highlighted fields");
        return;
      }
    }
    setSaving(publish ? "publish" : "draft");
    const res = await saveCampaign(toPayload(publish), campaignId);
    setSaving(null);
    if (!res.ok) {
      if (res.fieldErrors) setErrors(res.fieldErrors);
      toast.error(res.error);
      return;
    }
    toast.success(publish && !isPublished ? "Your campaign is live! 🎉" : editing ? "Changes saved" : "Draft saved");
    router.push(`/dashboard/campaigns/${res.id}${publish && !isPublished ? "?published=1" : ""}`);
    router.refresh();
  }

  function chooseType(t: CampaignType) {
    if (editing) return;
    setV((prev) => ({
      ...prev,
      campaign_type: t,
      event_category: "",
      items: prev.campaign_type === t ? prev.items : starterItems[t].map((s) => ({ key: newKey(), title: s.title, description: "", target: s.target, image_url: null, external_product_url: "" })),
    }));
    setErrors({});
  }

  const err = (k: string) => errors[k];

  return (
    <div className="mx-auto max-w-3xl">
      {/* Progress indicator */}
      <ol className="mb-8 grid grid-cols-5 gap-2" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button type="button" disabled={i > step || (editing && i === 0)} onClick={() => setStep(i)} className="w-full text-left disabled:cursor-default">
              <span className={cn("block h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-line")} />
              <span className={cn("mt-2 hidden text-xs font-semibold sm:block", i === step ? "text-primary" : "text-muted")}>{i + 1}. {label}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mb-2 text-xs font-semibold text-muted sm:hidden">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>

      <div className="rounded-[var(--radius-card)] border border-line bg-paper p-5 shadow-[var(--shadow-soft)] sm:p-8">
        {step === 0 && (
          <div>
            <h2 className="text-2xl font-extrabold">What are you raising for?</h2>
            <p className="mt-1 text-muted">You can&apos;t change the type later, but everything else is editable.</p>
            <div className="mt-6 grid gap-3" role="radiogroup" aria-label="Campaign type">
              {(Object.keys(campaignTypes) as CampaignType[]).map((t) => {
                const info = campaignTypes[t];
                return (
                  <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => chooseType(t)}
                    className={cn("flex items-center gap-4 rounded-2xl border p-4 text-left transition-colors sm:p-5",
                      type === t ? "border-primary bg-primary/[0.04] ring-1 ring-primary" : "border-line hover:border-primary/40")}>
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sage text-primary"><info.icon className="size-6" /></span>
                    <span className="flex-1">
                      <span className="block font-bold">{info.label}</span>
                      <span className="block text-sm text-muted">{info.description}</span>
                    </span>
                    {type === t && <Check className="size-5 text-primary" />}
                  </button>
                );
              })}
            </div>
            {err("campaign_type") && <p role="alert" className="mt-3 text-sm text-danger">{err("campaign_type")}</p>}
          </div>
        )}

        {step === 1 && type && (
          <div className="space-y-5">
            <h2 className="text-2xl font-extrabold">Tell people about it</h2>
            <Field label="Campaign title" htmlFor="title" error={err("title")}>
              <Input id="title" value={v.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder={type === "event" ? "Aline & Eric's Wedding" : type === "wishlist" ? "Keza's 25th Birthday Wishlist" : "Help me finish my degree"} aria-invalid={Boolean(err("title"))} />
            </Field>
            <Field label="Category" htmlFor="event_category" optional>
              <NativeSelect id="event_category" value={v.event_category} onChange={(e) => set("event_category", e.target.value)}>
                <option value="">Choose a category</option>
                {eventCategories[type].map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Description" htmlFor="description" error={err("description")} hint={`${v.description.length}/5000 · Explain what you're celebrating or working towards.`}>
              <Textarea id="description" value={v.description} maxLength={5000} rows={6} onChange={(e) => set("description", e.target.value)} aria-invalid={Boolean(err("description"))} />
            </Field>
            <div>
              <p className="mb-1.5 text-sm font-semibold">Cover image <span className="font-normal text-muted">(optional)</span></p>
              <ImageUpload value={v.cover_image_url} onChange={(url) => set("cover_image_url", url)} userId={userId} label="Upload a cover photo" kind={type} />
            </div>
            {type !== "personal_goal" && (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Event date" htmlFor="event_date" optional error={err("event_date")}>
                  <Input id="event_date" type="date" value={v.event_date} onChange={(e) => set("event_date", e.target.value)} />
                </Field>
                <Field label="Location" htmlFor="location" optional>
                  <Input id="location" value={v.location} maxLength={160} onChange={(e) => set("location", e.target.value)} placeholder="Kigali" />
                </Field>
              </div>
            )}
          </div>
        )}

        {step === 2 && type && (
          <div>
            <h2 className="text-2xl font-extrabold">{type === "event" ? "Budget breakdown" : type === "wishlist" ? "Your wishlist" : "Your target"}</h2>
            <p className="mt-1 text-muted">
              {type === "event" && "Split your budget into categories guests can contribute to. The overall target is the sum of the categories."}
              {type === "wishlist" && "Add the gifts you'd love. Several people can chip in towards one item. The target is the sum of all items."}
              {type === "personal_goal" && "How much do you need to reach your goal?"}
            </p>

            {(type === "personal_goal" || (type === "event" && v.items.length === 0)) && (
              <Field label="Overall target (RWF)" htmlFor="target" error={err("target_amount")} className="mt-6">
                <Input id="target" inputMode="numeric" value={v.target} onChange={(e) => set("target", e.target.value.replace(/[^\d,]/g, ""))} placeholder="3,500,000" className="figure text-lg font-bold" aria-invalid={Boolean(err("target_amount"))} />
              </Field>
            )}

            {type !== "personal_goal" && (
              <div className="mt-6 space-y-3">
                {v.items.map((item, idx) => (
                  <div key={item.key} className="rounded-2xl border border-line bg-cream/40 p-4">
                    <div className="flex items-start gap-2">
                      <GripVertical className="mt-3 size-4 shrink-0 text-muted/50" aria-hidden />
                      <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_170px]">
                        <Field label={type === "event" ? "Category name" : "Item name"} htmlFor={`item-${item.key}-title`} error={err(`items.${idx}.title`)}>
                          <Input id={`item-${item.key}-title`} value={item.title} maxLength={120} onChange={(e) => setItem(item.key, { title: e.target.value })} placeholder={type === "event" ? "Catering" : "Laptop"} />
                        </Field>
                        <Field label={type === "event" ? "Amount (RWF)" : "Price (RWF)"} htmlFor={`item-${item.key}-target`} error={err(`items.${idx}.target_amount`)}>
                          <Input id={`item-${item.key}-target`} inputMode="numeric" value={item.target} onChange={(e) => setItem(item.key, { target: e.target.value.replace(/[^\d,]/g, "") })} className="figure font-semibold" />
                        </Field>
                        <Field label="Short description" htmlFor={`item-${item.key}-desc`} optional className="sm:col-span-2">
                          <Input id={`item-${item.key}-desc`} value={item.description} maxLength={1000} onChange={(e) => setItem(item.key, { description: e.target.value })} />
                        </Field>
                        {type === "wishlist" && (
                          <>
                            <Field label="Example product link" htmlFor={`item-${item.key}-url`} optional error={err(`items.${idx}.external_product_url`)} className="sm:col-span-2">
                              <Input id={`item-${item.key}-url`} type="url" value={item.external_product_url} onChange={(e) => setItem(item.key, { external_product_url: e.target.value })} placeholder="https://" />
                            </Field>
                            <div className="sm:col-span-2 sm:max-w-56">
                              <ImageUpload value={item.image_url} onChange={(url) => setItem(item.key, { image_url: url })} userId={userId} label="Item photo" aspect="aspect-[4/3]" kind="item" />
                            </div>
                          </>
                        )}
                      </div>
                      <button type="button" onClick={() => setV((p) => ({ ...p, items: p.items.filter((i) => i.key !== item.key) }))}
                        className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger" aria-label={`Remove ${item.title || "item"}`}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    {item.raised ? <p className="mt-2 ml-6 text-xs text-muted">Already raised {formatMoney(item.raised)} — removing it will hide it, the records are kept.</p> : null}
                  </div>
                ))}
                {err("items") && <p role="alert" className="text-sm text-danger">{err("items")}</p>}
                <Button type="button" variant="secondary" onClick={() => setV((p) => ({ ...p, items: [...p.items, { key: newKey(), title: "", description: "", target: "", image_url: null, external_product_url: "" }] }))}>
                  <Plus /> Add {type === "event" ? "category" : "item"}
                </Button>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between rounded-2xl bg-primary px-5 py-4 text-paper">
              <span className="text-sm text-paper/80">Overall target</span>
              <span className="figure text-xl font-extrabold">{formatMoney(computedTarget)}</span>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-2xl font-extrabold">Privacy &amp; settings</h2>
            {isDirectPayments && (
              <fieldset className="mt-6 rounded-2xl border border-gold/40 bg-gold/10 p-4 sm:p-5">
                <legend className="px-1 text-sm font-bold">Where should guests send money?</legend>
                <p className="mb-4 text-sm text-muted">
                  Guests send mobile money straight to you, then you confirm each payment in your dashboard. Impano never holds the money.
                  This number is shown to people who open your contribution page.
                </p>
                <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                  <Field label="Service" htmlFor="payout_method">
                    <NativeSelect id="payout_method" value={v.payout_method} onChange={(e) => set("payout_method", e.target.value as "mtn_momo")}>
                      <option value="mtn_momo">MTN MoMo</option>
                      <option value="airtel_money">Airtel Money</option>
                    </NativeSelect>
                  </Field>
                  <Field label="Mobile money number" htmlFor="payout_number" error={err("payout_number")}>
                    <Input id="payout_number" type="tel" inputMode="tel" placeholder="078 123 4567" value={v.payout_number}
                      onChange={(e) => set("payout_number", e.target.value)} aria-invalid={Boolean(err("payout_number"))} />
                  </Field>
                  <Field label="Name on this number" htmlFor="payout_name" error={err("payout_name")} className="sm:col-span-2"
                    hint="Exactly as it appears when someone sends money to it, so guests know they've got the right person.">
                    <Input id="payout_name" value={v.payout_name} maxLength={80} onChange={(e) => set("payout_name", e.target.value)} aria-invalid={Boolean(err("payout_name"))} />
                  </Field>
                </div>
              </fieldset>
            )}
            <fieldset className="mt-6">
              <legend className="mb-2 text-sm font-semibold">Who can see this campaign?</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {(Object.keys(visibilityLabels) as Visibility[]).map((vis) => (
                  <label key={vis} className={cn("cursor-pointer rounded-2xl border p-4 transition-colors", v.visibility === vis ? "border-primary ring-1 ring-primary" : "border-line hover:border-primary/40")}>
                    <input type="radio" name="visibility" value={vis} checked={v.visibility === vis} onChange={() => set("visibility", vis)} className="sr-only" />
                    <span className="block font-semibold">{visibilityLabels[vis].label}</span>
                    <span className="mt-1 block text-xs text-muted">{visibilityLabels[vis].description}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-6 divide-y divide-line rounded-2xl border border-line px-4">
              <SwitchRow id="show_names" label="Show contributor names" description="When off, everyone appears as “Anonymous” publicly." checked={v.show_contributor_names} onCheckedChange={(c) => set("show_contributor_names", c)} />
              <SwitchRow id="show_amounts" label="Show contribution amounts" description="When off, the public page shows messages without amounts." checked={v.show_contribution_amounts} onCheckedChange={(c) => set("show_contribution_amounts", c)} />
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <Field label="Contribution deadline" htmlFor="deadline" optional error={err("deadline")} hint="Contributions close after this.">
                <Input id="deadline" type="datetime-local" value={v.deadline} onChange={(e) => set("deadline", e.target.value)} />
              </Field>
            </div>
            <Field label="Thank-you message" htmlFor="thank_you" optional className="mt-5" hint="Shown to contributors on their receipt.">
              <Textarea id="thank_you" value={v.thank_you_message} maxLength={500} rows={3} onChange={(e) => set("thank_you_message", e.target.value)} placeholder="Thank you for being part of our story!" />
            </Field>
          </div>
        )}

        {step === 4 && type && (
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold">Preview</h2>
              <Badge tone="info">{visibilityLabels[v.visibility].label}</Badge>
            </div>
            <p className="mt-1 text-muted">This is roughly what contributors will see.</p>
            <div className="mt-6 overflow-hidden rounded-2xl border border-line">
              <SmartImage src={v.cover_image_url} alt="" kind={type} className="aspect-[16/8] w-full" />
              <div className="p-5">
                <Badge tone="info">{categoryLabel(type, v.event_category)}</Badge>
                <h3 className="mt-2 text-2xl font-extrabold">{v.title}</h3>
                <p className="mt-3 line-clamp-4 text-sm whitespace-pre-line text-ink/80">{v.description}</p>
                <div className="mt-5 rounded-2xl bg-cream/60 p-4">
                  <FundingSummary raised={0} target={computedTarget} currency="RWF" contributors={0} />
                </div>
                {v.items.length > 0 && (
                  <ul className="mt-5 divide-y divide-line text-sm">
                    {v.items.map((i) => (
                      <li key={i.key} className="flex justify-between py-2.5"><span>{i.title}</span><span className="figure font-semibold">{formatMoney(parseAmount(i.target) ?? 0)}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {step > (editing ? 1 : 0) && (
          <Button variant="secondary" onClick={() => setStep((s) => s - 1)} disabled={Boolean(saving)}><ArrowLeft /> Back</Button>
        )}
        <div className="flex flex-1 flex-wrap justify-end gap-3">
          {step >= 2 && !isPublished && (
            <Button variant="ghost" onClick={() => save(false)} loading={saving === "draft"} disabled={Boolean(saving)}>Save draft</Button>
          )}
          {step >= 1 && editing && isPublished && step < STEPS.length - 1 && (
            <Button variant="ghost" onClick={() => save(true)} loading={saving === "publish"} disabled={Boolean(saving)}>Save changes</Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button onClick={goNext}>Continue <ArrowRight /></Button>
          ) : isPublished ? (
            <Button onClick={() => save(true)} loading={saving === "publish"}>Save changes</Button>
          ) : (
            <ConfirmDialog
              trigger={<Button loading={saving === "publish"} disabled={Boolean(saving)}>Publish campaign</Button>}
              title="Publish this campaign?"
              description={v.visibility === "private" ? "It will be active but private — only you can see it, and it can't receive contributions." : `People with the link will be able to view it${v.visibility === "public" ? " and it will appear on Explore" : ""}, and contribute.`}
              confirmLabel="Publish"
              onConfirm={() => save(true)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
