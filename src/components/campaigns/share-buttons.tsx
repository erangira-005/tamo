"use client";

import { useRef, useState } from "react";
import { recordShare } from "@/app/(public)/campaign/[slug]/actions";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import { brand } from "@/config/brand";

/**
 * WhatsApp, copy-link and the phone's native share sheet.
 * `url` is built on the server from NEXT_PUBLIC_SITE_URL so it is always
 * the correct public link (not a localhost or preview URL).
 */
export function ShareButtons({ url, title, slug, compact, className }: { url: string; title: string; slug?: string; compact?: boolean; className?: string }) {
  const counted = useRef(false);
  const count = () => {
    if (slug && !counted.current) {
      counted.current = true;
      void recordShare(slug);
    }
  };
  const [copied, setCopied] = useState(false);
  const text = `${title} — you can contribute here: ${url}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(text)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      count();
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Long-press the link to copy it.");
    }
  }

  async function nativeShare() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title, text: `${title}: contribute on ${brand.name}`, url });
        count();
      } catch {
        /* user cancelled */
      }
    } else {
      void copy();
    }
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      <Button asChild size={compact ? "sm" : "md"} className="bg-[#1F7A4D] hover:bg-[#186640]">
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={count}><MessageCircle /> WhatsApp</a>
      </Button>
      <Button variant="secondary" size={compact ? "sm" : "md"} onClick={copy}>
        {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}
      </Button>
      <Button variant="secondary" size={compact ? "sm" : "md"} onClick={nativeShare} aria-label="Share">
        <Share2 /> {compact ? "" : "Share"}
      </Button>
    </div>
  );
}
