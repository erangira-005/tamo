/* eslint-disable @next/next/no-img-element */
import { cn, initials } from "@/lib/utils";

export function Avatar({ name, src, className }: { name: string | null | undefined; src?: string | null; className?: string }) {
  return src ? (
    <img src={src} alt={name ?? ""} className={cn("size-10 rounded-full object-cover", className)} />
  ) : (
    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-sage text-sm font-bold text-primary", className)}>
      {initials(name)}
    </span>
  );
}
