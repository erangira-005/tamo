import Link from "next/link";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/** Text logo. Swap the mark for an <Image> once there is a designed logo. */
export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2", className)} aria-label={`${brand.name} home`}>
      <span aria-hidden className={cn("relative grid size-8 place-items-center rounded-[10px]", light ? "bg-paper" : "bg-primary")}>
        <span className={cn("absolute size-3 -translate-x-1 rounded-full", light ? "bg-primary" : "bg-gold")} />
        <span className={cn("absolute size-3 translate-x-1 rounded-full mix-blend-multiply", light ? "bg-gold" : "bg-paper/90")} />
      </span>
      <span className={cn("font-[family-name:var(--font-display)] text-[22px] font-extrabold tracking-tight", light ? "text-paper" : "text-primary")}>
        {brand.logo.mark}
      </span>
    </Link>
  );
}
