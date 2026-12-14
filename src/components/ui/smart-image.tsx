"use client";

/* eslint-disable @next/next/no-img-element -- images come from Supabase Storage or /public and may be any size; we handle loading + fallback ourselves */
import { useState } from "react";
import { CalendarHeart, Gift, GraduationCap, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const fallbackIcons = { event: CalendarHeart, wishlist: Gift, personal_goal: GraduationCap, item: Gift, generic: ImageIcon };

/**
 * An <img> that shows a branded illustration instead of a broken image
 * when the URL is missing or fails to load.
 */
export function SmartImage({ src, alt, className, kind = "generic", eager }: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  kind?: keyof typeof fallbackIcons;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = fallbackIcons[kind];
  if (!src || failed) {
    return (
      <div role="img" aria-label={alt} className={cn("relative grid place-items-center overflow-hidden bg-primary", className)}>
        <svg className="absolute inset-0 size-full opacity-25" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <defs>
            <pattern id="fb-pattern" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <path d="M0 12h24M12 0v24" stroke="#C5A56B" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="200" height="120" fill="url(#fb-pattern)" />
        </svg>
        <div className="relative grid size-14 place-items-center rounded-2xl bg-paper/10 text-gold ring-1 ring-gold/40">
          <Icon className="size-7" aria-hidden />
        </div>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
