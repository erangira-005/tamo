import Link from "next/link";
import { ArrowRight, BadgeCheck, EyeOff, Link2, ListChecks, LockKeyhole, PenLine, Receipt, Sparkles, WalletCards } from "lucide-react";
import { brand } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { EmptyState } from "@/components/ui/empty-state";
import { campaignTypes } from "@/lib/campaign-labels";
import { listPublicCampaigns } from "@/lib/data/public";
import type { CampaignType } from "@/types";

export default async function HomePage() {
  const featured = await listPublicCampaigns({ limit: 6 }).catch(() => []);
  const hasDemo = featured.some((c) => c.is_demo);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-16 sm:px-6 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:pb-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-paper px-3 py-1 text-xs font-semibold text-gold-dark">
              <Sparkles className="size-3.5" aria-hidden /> Celebrations, gifts &amp; goals — together
            </p>
            <h1 className="mt-5 text-[40px] leading-[1.05] font-extrabold text-primary-dark sm:text-6xl">
              Big moments are better when we celebrate together.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              Create beautiful campaign pages, share your goals with the people you love, and let everyone contribute towards making your dreams possible.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg"><Link href="/dashboard/campaigns/new">Create a campaign <ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="secondary"><Link href="/explore">Explore campaigns</Link></Button>
            </div>
            <p className="mt-5 text-sm text-muted">Free to create · Contributors don&apos;t need an account · MTN MoMo, Airtel Money &amp; cards (coming soon)</p>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="What you can create" title="One link for every kind of big moment" />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {(Object.keys(campaignTypes) as CampaignType[]).map((type) => {
            const t = campaignTypes[type];
            return (
              <Link key={type} href={`/explore?type=${type}`} className="group overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-lift)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- local SVG illustration */}
                <img src={t.cover} alt="" className="aspect-[16/9] w-full object-cover" />
                <div className="p-6">
                  <div className="flex items-center gap-2.5">
                    <t.icon className="size-5 text-gold-dark" aria-hidden />
                    <h3 className="text-xl font-bold">{t.plural}</h3>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{t.description}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                    Explore {t.plural.toLowerCase()} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-20 bg-primary text-paper">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="How it works" title="Replace the WhatsApp spreadsheet in three steps" light />
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { icon: PenLine, title: "Create your campaign", text: "Add your story, a cover photo and a target. Split it into budget categories or list the gifts you'd love." },
              { icon: Link2, title: "Share your link", text: "Send one link to your WhatsApp groups, family and friends. It opens in any phone browser — no app needed." },
              { icon: WalletCards, title: "Receive contributions", text: "Every confirmed contribution is tracked automatically with the giver's name and message. No more manual lists." },
            ].map((step, i) => (
              <li key={step.title} className="relative rounded-[var(--radius-card)] border border-paper/10 bg-paper/[0.04] p-7">
                <span className="figure absolute top-6 right-6 text-5xl font-extrabold text-paper/10">0{i + 1}</span>
                <div className="grid size-12 place-items-center rounded-2xl bg-gold text-primary-dark">
                  <step.icon className="size-5" aria-hidden />
                </div>
                <h3 className="mt-5 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-paper/75">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FEATURED */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading eyebrow="Featured campaigns" title="See what people are celebrating" align="left" />
          <Button asChild variant="secondary"><Link href="/explore">View all <ArrowRight /></Link></Button>
        </div>
        {hasDemo && (
          <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-dark">
            These are <strong>demonstration campaigns</strong> with fictional people. Contributions to them use simulated payments only.
          </p>
        )}
        {featured.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((c) => <CampaignCard key={c.slug} campaign={c} />)}
          </div>
        ) : (
          <EmptyState className="mt-8" icon={Sparkles} title="No public campaigns yet" description="Be the first to create one." action={<Button asChild><Link href="/dashboard/campaigns/new">Create a campaign</Link></Button>} />
        )}
      </section>

      {/* TRUST */}
      <section className="border-y border-line bg-paper">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="Built on trust" title="Clear records for organizers. Peace of mind for contributors." />
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: ListChecks, title: "Transparent tracking", text: "Progress only counts payments that are confirmed — never pending or failed ones." },
              { icon: Receipt, title: "Payment confirmation", text: "Contributors get a receipt with a reference number once their payment is confirmed." },
              { icon: EyeOff, title: "Privacy options", text: "Give anonymously, and organizers can hide names or amounts from the public page." },
              { icon: LockKeyhole, title: "Secure accounts", text: "Organizer accounts use industry-standard authentication. Only you can manage your campaigns." },
            ].map((f) => (
              <div key={f.title}>
                <f.icon className="size-6 text-primary" aria-hidden />
                <h3 className="mt-4 font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.text}</p>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-12 max-w-2xl text-center text-xs leading-relaxed text-muted">
            {brand.name} provides tools to organize contributions. We do not verify every campaign — only give to people you know and trust.
            See <Link href="/help" className="underline">Help</Link> and <Link href="/terms" className="underline">Terms</Link>.
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-primary-dark px-6 py-14 text-center text-paper sm:px-12">
          {/* eslint-disable-next-line @next/next/no-img-element -- decorative */}
          <img src="/images/community.svg" alt="" className="absolute inset-0 size-full object-cover opacity-20" />
          <div className="relative">
            <BadgeCheck className="mx-auto size-8 text-gold" aria-hidden />
            <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-extrabold sm:text-4xl">{brand.tagline}</h2>
            <p className="mx-auto mt-3 max-w-lg text-paper/75">Set up your campaign in minutes and share it with everyone who wants to be part of your moment.</p>
            <Button asChild size="lg" variant="gold" className="mt-8"><Link href="/dashboard/campaigns/new">Create your campaign</Link></Button>
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHeading({ eyebrow, title, light, align = "center" }: { eyebrow: string; title: string; light?: boolean; align?: "center" | "left" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : ""}>
      <p className={`text-xs font-bold tracking-[0.16em] uppercase ${light ? "text-gold" : "text-gold-dark"}`}>{eyebrow}</p>
      <h2 className={`mt-3 text-3xl leading-tight font-extrabold sm:text-4xl ${light ? "text-paper" : "text-primary-dark"}`}>{title}</h2>
    </div>
  );
}

/** Desktop + phone composition built from real UI pieces (no stock image needed). */
function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[540px]" aria-hidden>
      <div className="absolute -top-8 -right-6 size-56 rounded-full bg-gold/25 blur-3xl" />
      <div className="absolute -bottom-10 -left-8 size-56 rounded-full bg-primary/15 blur-3xl" />
      {/* desktop */}
      <div className="relative rounded-2xl border border-line bg-paper shadow-[var(--shadow-lift)]">
        <div className="flex items-center gap-1.5 border-b border-line px-4 py-3">
          <span className="size-2.5 rounded-full bg-line" /><span className="size-2.5 rounded-full bg-line" /><span className="size-2.5 rounded-full bg-line" />
          <span className="ml-3 h-5 flex-1 rounded-full bg-cream px-3 text-[10px] leading-5 text-muted">tamo.rw/campaign/aline-and-eric-wedding</span>
        </div>
        <div className="grid grid-cols-[1.3fr_1fr] gap-4 p-4">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
            <img src="/images/demo/wedding.svg" alt="" className="aspect-[16/10] w-full rounded-xl object-cover" />
            <p className="mt-3 text-sm font-bold">Aline &amp; Eric&apos;s Wedding</p>
            <div className="mt-2 space-y-2">
              {[["Venue", 36], ["Catering", 27], ["Photography", 100]].map(([label, p]) => (
                <div key={label as string}>
                  <div className="flex justify-between text-[10px] text-muted"><span>{label}</span><span>{p}%</span></div>
                  <ProgressBar percent={p as number} size="sm" />
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-cream p-3">
            <p className="figure text-lg font-extrabold text-primary">RWF 8,450,000</p>
            <p className="text-[10px] text-muted">raised of RWF 20,000,000</p>
            <ProgressBar percent={42} className="mt-2" />
            <div className="mt-3 h-8 rounded-full bg-primary text-center text-[11px] leading-8 font-semibold text-paper">Contribute now</div>
            <div className="mt-3 space-y-2">
              {["Claudine M.", "Uwimana family", "Anonymous"].map((n) => (
                <div key={n} className="flex items-center gap-2">
                  <span className="size-5 rounded-full bg-sage" /><span className="text-[10px] font-semibold">{n}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* phone */}
      <div className="absolute -bottom-10 -left-4 w-[170px] rounded-[1.6rem] border-[5px] border-primary-dark bg-paper p-2.5 shadow-[var(--shadow-lift)] sm:-left-10 sm:w-[190px]">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" />
        {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
        <img src="/images/demo/birthday.svg" alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
        <p className="mt-2 text-[11px] font-bold">Laptop</p>
        <ProgressBar percent={32} size="sm" className="mt-1.5" />
        <p className="mt-1 text-[9px] text-muted">RWF 300,000 of 950,000</p>
        <div className="mt-2 grid grid-cols-2 gap-1">
          <div className="h-6 rounded-full bg-primary text-center text-[9px] leading-6 font-semibold text-paper">Chip in</div>
          <div className="h-6 rounded-full border border-line text-center text-[9px] leading-6 font-semibold">Gift rest</div>
        </div>
      </div>
      <div className="absolute -top-4 right-4 rounded-2xl border border-line bg-paper px-3 py-2 shadow-[var(--shadow-soft)]">
        <p className="text-[10px] text-muted">New contribution</p>
        <p className="figure text-sm font-bold text-success">+ RWF 50,000</p>
      </div>
    </div>
  );
}
