/* eslint-disable @next/next/no-img-element -- local, pre-sized scene images */
import Link from "next/link";
import { ArrowRight, Check, Search } from "lucide-react";
import { isDirectPayments, site } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { listPublicCampaigns } from "@/lib/data/public";
import { formatMoney } from "@/lib/utils/money";

const occasions = [
  { label: "Weddings", image: "wedding" },
  { label: "Birthdays", image: "birthday" },
  { label: "Baby showers", image: "baby" },
  { label: "Graduations", image: "graduation" },
  { label: "New homes", image: "moving" },
  { label: "Studies", image: "study" },
  { label: "Starting a business", image: "business" },
  { label: "Honeymoons & trips", image: "honeymoon" },
];

const scene = (name: string) => `/images/impano/scenes/${name}.jpg`;

export default async function HomePage() {
  const featured = await listPublicCampaigns({ limit: 6, atLeast: 3 }).catch(() => []);

  return (
    <>
      {/* HERO */}
      <section id="home-hero" className="overflow-hidden bg-wall">
        <div className="relative z-10 mx-auto max-w-6xl px-4 pt-8 text-center sm:px-6 md:pt-14">
          <h1 className="mx-auto max-w-3xl text-[44px] leading-[0.98] text-balance text-primary sm:text-6xl md:text-7xl">The gifts you&apos;d really love</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-ink/80">
            Make one list for your wedding, your baby, your new home or your next big step. Friends give a gift from it, or put money
            together for a fridge, a flight or your school fees.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg"><Link href="/dashboard/campaigns/new">Create your list</Link></Button>
            <Button asChild size="lg" variant="secondary">
              <Link href={`/campaign/${site.exampleListSlug}`}>See an example</Link>
            </Button>
          </div>
        </div>
        {/* Pulled up under the buttons and faded in at the top, so there's no empty strip of wall. */}
        <img src={scene("hero")} alt=""
          className="-mt-6 block aspect-[1/0.86] w-full object-cover object-bottom [mask-image:linear-gradient(transparent,#000_16%)] sm:aspect-[1800/960] sm:-mt-[clamp(20px,9vw,150px)]" />
      </section>

      {/* FIND */}
      <section className="border-b border-line bg-paper">
        <form action="/explore" className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:px-6" role="search">
          <label htmlFor="find" className="font-semibold whitespace-nowrap">Looking for someone&apos;s list?</label>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input id="find" name="q" placeholder="Their name or the occasion" className="pl-10" />
          </div>
          <Button type="submit" variant="secondary">Find it</Button>
        </form>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 md:py-16">
        <h2 className="text-3xl sm:text-4xl">Three steps, about five minutes</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
          {[
            { title: "Choose what you'd love", text: "Add gifts with a price, split a wedding budget into parts, or set a goal like a trip or school fees.", image: "shelf" },
            { title: "Send one link", text: "Every list has its own page with your photo and story. It opens straight from WhatsApp, and guests don't need an account.", image: "journey" },
            {
              title: "It really happens",
              text: isDirectPayments
                ? "Guests send mobile money straight to you. You confirm what arrives, and everyone sees each gift fill up."
                : "Everyone sees each gift fill up as contributions are confirmed.",
              image: "festive",
            },
          ].map((step, i) => (
            <li key={step.title} className="grid grid-cols-[112px_1fr] items-start gap-4 md:block">
              <img src={scene(step.image)} alt="" className="aspect-square w-full rounded-lg object-cover md:aspect-[4/3]" />
              <div>
              <p className="text-sm font-semibold text-primary md:mt-4">Step {i + 1}</p>
              <h3 className="mt-1 text-lg font-semibold">{step.title}</h3>
              <p className="mt-1.5 text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* OCCASIONS */}
      <section className="border-y border-line bg-paper">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <h2 className="text-3xl sm:text-4xl">Whatever you&apos;re celebrating</h2>
        <p className="mt-3 max-w-xl text-muted">Big days, small ones and fresh starts. If people are asking what to bring, you&apos;ve got a reason to make a list.</p>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-4">
          {occasions.map((o) => (
            <Link key={o.label} href="/dashboard/campaigns/new" className="group">
              <div className="overflow-hidden rounded-lg">
                <img src={scene(o.image)} alt="" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              </div>
              <p className="serif mt-3 text-xl">{o.label}</p>
            </Link>
          ))}
        </div>
        </div>
      </section>

      {/* GROUP GIFT */}
      <section className="bg-leaf text-[#eef1e8]">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 md:gap-12 md:py-16">
          <img src={scene("groupgift")} alt="" className="aspect-[4/3] w-full rounded-lg object-cover md:aspect-square" />
          <div>
            <h2 className="text-3xl text-white sm:text-[40px]">Nobody has to buy the fridge alone</h2>
            <p className="mt-4 text-[#cfdacb]">
              Any gift can be shared, from a fridge to a 35,000 RWF basket. Everyone gives what they can, and the page shows how much is left.
            </p>
            <ul className="mt-6">
              {([["Uncle Théogène", 200000], ["The team at work", 300000], ["Divine", 100000], ["A friend, quietly", 50000]] as const).map(([who, amount]) => (
                <li key={who} className="flex justify-between border-b border-white/20 py-3 tabular-nums">
                  <span>{who}</span><strong className="font-semibold">{formatMoney(amount)}</strong>
                </li>
              ))}
            </ul>
            <ProgressBar percent={76} onDark className="mt-5" label="Example fridge progress" />
            <div className="mt-2 flex justify-between text-lg tabular-nums">
              <span>650,000 RWF raised</span><span className="text-[#cfdacb]">200,000 RWF to go</span>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="text-3xl sm:text-4xl">Lists people are sharing</h2>
            <Button asChild variant="secondary"><Link href="/explore">See all <ArrowRight /></Link></Button>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((c) => <CampaignCard key={c.slug} campaign={c} />)}
          </div>
        </section>
      )}

      {/* TRUST */}
      <section className="border-t border-line bg-paper">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_1.2fr] md:gap-10 md:py-16">
          <div>
            <h2 className="text-3xl sm:text-4xl">You&apos;ll always know where your money is</h2>
            <p className="mt-4 text-muted">Giving online should feel as certain as handing it over in an envelope.</p>
          </div>
          <dl className="divide-y divide-line border-t border-line">
            {(isDirectPayments
              ? [
                  ["It goes straight to them", "You send mobile money directly to the person celebrating. Impano never holds it."],
                  ["Nothing counts until it arrives", "A contribution appears on the page only once the organizer confirms they received it."],
                  ["You keep a receipt", "Your receipt page shows when your gift was confirmed, so you're never left wondering."],
                  ["Private things stay private", "Give anonymously if you like. Your email is never shown, and your phone only to the organizer."],
                ]
              : [
                  ["Only confirmed payments count", "Progress never includes pending or failed payments."],
                  ["You keep a receipt", "Every contribution has a receipt with its own reference."],
                  ["Private things stay private", "Give anonymously, and organizers can hide names or amounts."],
                ]
            ).map(([title, text]) => (
              <div key={title} className="grid gap-1 py-5 sm:grid-cols-[1fr_1.3fr] sm:gap-6">
                <dt className="serif text-xl">{title}</dt>
                <dd className="text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-wall">
        <div className="mx-auto max-w-6xl px-4 py-12 text-center sm:px-6 md:py-16">
          <h2 className="mx-auto max-w-2xl text-4xl text-primary sm:text-5xl">What would you put on yours?</h2>
          <Button asChild size="lg" className="mt-8"><Link href="/dashboard/campaigns/new">Create your list</Link></Button>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-ink/70">
            {["Free to create", "Guests don't need an account"].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><Check className="size-4" aria-hidden />{t}</li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
