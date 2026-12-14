import { DemoBanner } from "@/components/layout/demo-banner";
import { Logo } from "@/components/layout/logo";
import { LockKeyhole } from "lucide-react";

/** Minimal, distraction-free layout for checkout and payment results. */
export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DemoBanner />
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Logo />
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted"><LockKeyhole className="size-3.5" /> Secure checkout</span>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
    </>
  );
}
