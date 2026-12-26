import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand } from "@/config/brand";

/**
 * Simple content pages linked from the footer.
 * The legal texts are PLACEHOLDERS and must be written/reviewed by a lawyer
 * before launch (see SECURITY_CHECKLIST.md).
 */
type Page = { title: string; intro: string; sections: { heading: string; body: React.ReactNode }[] };

const pages: Record<string, Page> = {
  about: {
    title: `About ${brand.name}`,
    intro: `${brand.name} helps people in Rwanda organize collective contributions for weddings, birthdays, gifts and personal goals — replacing WhatsApp lists and manual records with one shareable page.`,
    sections: [
      { heading: "Why we built it", body: "When someone plans a wedding or a big celebration, friends and family want to help. Today that usually means a WhatsApp group, a phone number for mobile money, and someone writing down who paid. It works, but it is easy to lose track and hard to say thank you properly." },
      { heading: "What Impano does", body: "Organizers create a campaign page with a target, a budget breakdown or a wishlist. Guests open the link, choose what to give and send it. Every confirmed contribution is recorded automatically." },
      { heading: "Where we are", body: "Impano is an early-stage product. During the beta, guests send money directly to organizers while we complete partnerships with licensed payment providers." },
    ],
  },
  contact: {
    title: "Contact us",
    intro: "We'd love to hear from you — questions, feedback or partnership ideas.",
    sections: [
      { heading: "Email", body: <a className="text-primary underline" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a> },
      { heading: "Report a campaign", body: "If a campaign looks suspicious, open it and use “Report this campaign” at the bottom of the page. Our team reviews every report." },
      { heading: "Location", body: "Kigali, Rwanda" },
    ],
  },
  help: {
    title: "Help centre",
    intro: "Answers to the most common questions.",
    sections: [
      { heading: "Do contributors need an account?", body: "No. Anyone with the link can open a campaign and contribute from their phone browser." },
      { heading: "When does my gift show on the list?", body: "Only after it's confirmed. During the beta, that's when the organizer confirms the money arrived. Pending or failed payments are never counted in the total." },
      { heading: "Can I contribute anonymously?", body: "Yes. Turn on “Contribute anonymously” at checkout. The organizer can still see your name for their records, but the public page shows “Anonymous”." },
      { heading: "How do organizers receive the money?", body: <>During the beta, guests send mobile money straight to the organizer&apos;s own number, and the organizer confirms each gift. {brand.name} never holds the money. See <Link href="/payments" className="text-primary underline">Payment information</Link>.</> },
      { heading: "Is every campaign verified?", body: "No. Some campaigns may carry a “Verified” badge after review, but you should only contribute to people you know and trust." },
    ],
  },
  payments: {
    title: "Payment information",
    intro: "How payments work on Impano today, and what will change.",
    sections: [
      { heading: "Beta: you pay the organizer directly", body: "During the beta, you send mobile money straight to the organizer's own MTN MoMo or Airtel Money number, shown on the checkout page. Then you tell us you've sent it, and the organizer confirms when it arrives. Your gift appears on the list only after that." },
      { heading: "Impano never holds your money", body: "Because the money goes straight from your phone to theirs, Impano never receives, holds or moves it. Check the name shown by your mobile money before you confirm a transfer, and only give to people you know and trust." },
      { heading: "If something goes wrong", body: "If you sent money to the wrong number, contact your mobile money provider straight away. If an organizer doesn't confirm your gift, contact them directly, or report the list and we'll look into it." },
      { heading: "Planned payment methods", body: "MTN Mobile Money, Airtel Money and Visa/Mastercard through an approved, licensed provider." },
      { heading: "Later: paying on Impano", body: `We plan to let you pay inside ${brand.name} through a licensed payment partner, who would pass the money on to the organizer. ${brand.name} will still not pool or hold customer funds.` },
      { heading: "Before live payments", body: "We will only enable real payments after the provider agreement, organizer onboarding, direct settlement and all applicable National Bank of Rwanda requirements have been confirmed." },
    ],
  },
  privacy: {
    title: "Privacy policy",
    intro: "DRAFT — placeholder text. This policy must be completed and reviewed against Rwanda's data protection law (Law No. 058/2021) before launch.",
    sections: [
      { heading: "What we collect", body: "Organizer account details (name, email, phone). Contributor details entered at checkout (name, optional email and phone, optional message)." },
      { heading: "What is public", body: "Campaign pages show contributor names and messages only as permitted by the contributor's anonymity choice and the organizer's settings. Emails and phone numbers are never shown publicly." },
      { heading: "Payment data", body: "We never store mobile money PINs or card numbers. These are handled only by the payment provider." },
      { heading: "Your rights", body: `Contact ${brand.supportEmail} to access, correct or delete your data.` },
    ],
  },
  terms: {
    title: "Terms of service",
    intro: "DRAFT — placeholder text. Final terms (including refunds and disputes) must be prepared with legal advice before launch.",
    sections: [
      { heading: "Using Impano", body: "Organizers are responsible for the accuracy of their campaigns and for using contributions as described." },
      { heading: "Prohibited campaigns", body: "Fraudulent, misleading, illegal or hateful campaigns are not allowed and may be suspended." },
      { heading: "Payments", body: "While in demo mode, no real payments are processed. Live payment terms, fees, refunds and dispute procedures will be published before launch." },
    ],
  },
};

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(pages).map((page) => ({ page }));
}

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  return { title: pages[page]?.title };
}

export default async function InfoPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const content = pages[page];
  if (!content) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-4xl text-primary-dark">{content.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">{content.intro}</p>
      <div className="mt-10 space-y-8">
        {content.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-xl font-bold">{s.heading}</h2>
            <div className="mt-2 leading-relaxed text-ink/85">{s.body}</div>
          </section>
        ))}
      </div>
    </article>
  );
}
