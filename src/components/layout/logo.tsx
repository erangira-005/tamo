import Link from "next/link";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/** The Agaseke basket mark (same drawing as src/app/icon.svg). */
export function AgasekeMark({ className, light }: { className?: string; light?: boolean }) {
  const fill = light ? "#ffffff" : "var(--brand-primary)";
  const cut = light ? "var(--brand-primary)" : "var(--brand-cream)";
  return (
    <svg viewBox="7 3.5 18 25" className={cn("h-6 w-auto", className)} aria-hidden>
      <path fill={fill} d="M16 4c.6 3.4 2.6 6 5 8 1.7 1.4 2.8 2.7 3.2 4.3H7.8C8.2 14.7 9.3 13.4 11 12c2.4-2 4.4-4.6 5-8zM7.5 18h17c.6 4.5-2.2 9.5-5.4 10h-6.2C9.7 27.5 6.9 22.5 7.5 18z" />
      <path fill="none" stroke={cut} strokeWidth="1.5" d="m8 23.5 2.7-3 2.7 3 2.6-3 2.7 3 2.6-3 2.7 3" />
    </svg>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2", className)} aria-label={`${brand.name} home`}>
      <AgasekeMark light={light} />
      <span className={cn("font-[family-name:var(--font-serif)] text-[24px] leading-none", light ? "text-white" : "text-primary")}>
        {brand.logo.mark}
      </span>
    </Link>
  );
}
