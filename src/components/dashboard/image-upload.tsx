"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SmartImage } from "@/components/ui/smart-image";
import { cn } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

/**
 * Uploads straight from the browser to Supabase Storage, into a folder named
 * after the user's id. Storage policies only allow writing to your own
 * folder, and the bucket itself enforces the 5 MB / image-type limits —
 * the checks here are just for quick feedback.
 */
export function ImageUpload({ value, onChange, userId, label, aspect = "aspect-[16/9]", kind = "generic" }: {
  value: string | null;
  onChange: (url: string | null) => void;
  userId: string;
  label: string;
  aspect?: string;
  kind?: "event" | "wishlist" | "personal_goal" | "item" | "generic";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function upload(file: File) {
    setError(undefined);
    if (!ALLOWED.includes(file.type)) return setError("Use a JPG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return setError("Images must be 5 MB or smaller.");
    setUploading(true);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const supabase = createClient();
    const { error: uploadError } = await supabase.storage.from("campaign-images").upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) {
      setUploading(false);
      return setError("Upload failed. Please try again.");
    }
    const { data } = supabase.storage.from("campaign-images").getPublicUrl(path);
    onChange(data.publicUrl);
    setUploading(false);
  }

  return (
    <div>
      <div className={cn("group relative overflow-hidden rounded-2xl border border-dashed border-line bg-cream/60", aspect)}>
        {value ? (
          <>
            <SmartImage src={value} alt={label} kind={kind} className="size-full" />
            <button type="button" onClick={() => onChange(null)} className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-paper/95 px-3 py-1.5 text-xs font-semibold text-danger shadow">
              <Trash2 className="size-3.5" /> Remove
            </button>
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} disabled={uploading}
            className="flex size-full flex-col items-center justify-center gap-2 p-4 text-sm text-muted hover:bg-sage/50">
            {uploading ? <Loader2 className="size-6 animate-spin text-primary" /> : <ImagePlus className="size-6 text-primary" />}
            <span className="font-semibold text-ink">{uploading ? "Uploading…" : label}</span>
            <span className="text-xs">JPG, PNG or WebP · up to 5 MB</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept={ALLOWED.join(",")} className="sr-only" tabIndex={-1} aria-label={label}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
      {error && <p role="alert" className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
}
