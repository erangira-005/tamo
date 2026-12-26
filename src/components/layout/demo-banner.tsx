import { FlaskConical, Sparkles } from "lucide-react";
import { isDemoPayments, isDirectPayments } from "@/config/site";

/**
 * Thin strip above every page that says how payments work right now:
 * simulated (demo) or sent straight to the organizer (beta).
 */
export function DemoBanner() {
  if (isDemoPayments) {
    return (
      <div className="bg-ink px-4 py-2 text-center text-xs text-white/85 sm:text-[13px]">
        <FlaskConical className="mr-1.5 inline size-3.5 text-gold" aria-hidden />
        <strong className="font-semibold text-gold">Demo mode:</strong> payments are simulated. No real money is collected or moved.
      </div>
    );
  }
  if (isDirectPayments) {
    return (
      <div className="bg-ink px-4 py-2 text-center text-xs text-white/85 sm:text-[13px]">
        <Sparkles className="mr-1.5 inline size-3.5 text-gold" aria-hidden />
        <strong className="font-semibold text-gold">Beta:</strong> contributions go straight to the organizer&apos;s mobile money. Impano never holds your money.
      </div>
    );
  }
  return null;
}
