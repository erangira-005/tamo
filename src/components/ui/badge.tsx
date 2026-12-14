import * as React from "react";
import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-line/70 text-ink",
  success: "bg-success/12 text-success",
  warning: "bg-warning/14 text-warning",
  danger: "bg-danger/12 text-danger",
  info: "bg-primary/10 text-primary",
  gold: "bg-gold/20 text-gold-dark",
  demo: "bg-gold/25 text-gold-dark border border-gold/50",
} as const;

export type BadgeTone = keyof typeof tones;

export function Badge({ tone = "neutral", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3", tones[tone], className)}
      {...props}
    />
  );
}
