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
      { heading: "What Tamo does", body: "Organizers create a campaign page with a target, a budget breakdown or a wishlist. Contributors open the link, choose what to support and pay. Every confirmed contribution is recorded automatically." },
      { heading: "Where we are", body: "Tamo is an early-stage product. Payments are currently in demo mode while we complete provider onboarding and regulatory checks." },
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
      { heading: "When does my contribution show on the campaign?", body: "Only after the payment is confirmed. Pending or failed payments are never counted in the total." },
      { heading: "Can I contribute anonymously?", body: "Yes. Turn on “Contribute anonymously” at checkout. The organizer can still see your name for their records, but the public page shows “Anonymous”." },
      { heading: "How do organizers receive the money?", body: <>In the current demo, no real money moves. In the future, payments will be collected by a licensed payment provider and settled directly to the organizer — {brand.name} will not hold funds. See <Link href="/payments" className="text-primary underline">Payment information</Link>.</> },
      { heading: "Is every campaign verified?", body: "No. Some campaigns may carry a “Verified” badge after review, but you should only contribute to people you know and trust." },
    ],
  },
  payments: {
    title: "Payment information",
    intro: "How payments work on Tamo today, and what will change.",
    sections: [
      { heading: "Demo mode (now)", body: "All payments are simulated by a demo provider. No mobile money prompt is sent, no card is charged and no money is moved. Demo receipts are clearly labelled." },
      { heading: "Planned payment methods", body: "MTN Mobile Money, Airtel Money and Visa/Mastercard through an approved, licensed provider." },
      { heading: "Who holds the money?", body: `${brand.name} is designed so that a licensed provider collects payments and settles them directly to the organizer. ${brand.name} does not pool or hold customer funds.` },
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
      { heading: "Using Tamo", body: "Organizers are responsible for the accuracy of their campaigns and for using contributions as described." },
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
      <h1 className="text-4xl font-extrabold text-primary-dark">{content.title}</h1>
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
