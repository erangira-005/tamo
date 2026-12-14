import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { site } from "@/config/site";

/** Merge Tailwind class names, letting later classes win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "Aline & Eric's Wedding!" -> "aline-eric-s-wedding" */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Slug plus a short random suffix so two "My Wedding" campaigns don't clash. */
export function uniqueSlug(title: string): string {
  const base = slugify(title) || "campaign";
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}-${suffix}`;
}

export function formatDate(value: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = {}) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  // Always show Rwanda time, whether the page was rendered on a server in
  // the US (Vercel) or in the contributor's browser.
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: site.timeZone, ...opts }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined) {
  return formatDate(value, { hour: "2-digit", minute: "2-digit" });
}

/** Whole days from today (Rwanda time) until a date (negative if in the past). */
export function daysUntil(value: string | Date): number {
  const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: site.timeZone }).format(d); // YYYY-MM-DD
  const target = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : dayKey(new Date(value));
  return Math.round((Date.parse(target) - Date.parse(dayKey(new Date()))) / 86_400_000);
}

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(/[\s&]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function campaignUrl(baseUrl: string, slug: string) {
  return `${baseUrl.replace(/\/$/, "")}/campaign/${slug}`;
}
