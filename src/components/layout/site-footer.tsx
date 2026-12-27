import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { brand } from "@/config/brand";
import { Logo } from "./logo";

// Lucide no longer ships brand icons, so these are simple inline marks.
function Instagram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
    </svg>
  );
}
function Twitter({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden>
      <path d="M4 4l16 16M20 4L4 20" />
    </svg>
  );
}

const columns = [
  { title: "Impano", links: [{ href: "/about", label: "About" }, { href: "/explore", label: "Explore" }, { href: "/#how-it-works", label: "How it works" }] },
  { title: "Support", links: [{ href: "/help", label: "Help" }, { href: "/given", label: "Gifts you've given" }, { href: "/contact", label: "Contact" }, { href: "/payments", label: "Payment information" }] },
  { title: "Legal", links: [{ href: "/privacy", label: "Privacy policy" }, { href: "/terms", label: "Terms of service" }] },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-primary text-white/80">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)] md:py-14">
        <div className="col-span-2 md:col-span-1">
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">{brand.meaning} Made in Rwanda, for every celebration.</p>
          <div className="mt-5 flex gap-2 empty:hidden">
            {([
              { href: brand.social.instagram, label: "Instagram", Icon: Instagram },
              { href: brand.social.x, label: "X (Twitter)", Icon: Twitter },
              { href: brand.social.whatsapp, label: "WhatsApp", Icon: MessageCircle },
            ] as const).filter((s) => s.href).map(({ href, label, Icon }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                className="grid size-9 place-items-center rounded-full border border-white/20 transition-colors hover:border-gold hover:text-gold">
                <Icon className="size-4" />
              </a>
            ))}
          </div>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <p className="text-xs font-bold tracking-[0.14em] text-gold uppercase">{col.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {col.links.map((l) => (
                <li key={l.href}><Link href={l.href} className="hover:text-white">{l.label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-white/60 sm:flex-row sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} {brand.name}. All rights reserved.</p>
          <p>Prices in Rwandan francs (RWF). {brand.name} does not hold contributors&apos; money.</p>
        </div>
      </div>
    </footer>
  );
}
