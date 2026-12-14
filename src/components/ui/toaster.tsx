"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      toastOptions={{
        classNames: {
          toast: "!rounded-2xl !border-line !bg-paper !text-ink !shadow-[var(--shadow-lift)] !font-sans",
          description: "!text-muted",
        },
      }}
    />
  );
}

export { toast } from "sonner";
