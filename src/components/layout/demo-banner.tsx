import { FlaskConical } from "lucide-react";
import { isDemoPayments } from "@/config/site";

/** Always visible while payments are simulated. */
export function DemoBanner() {
  if (!isDemoPayments) return null;
  return (
    <div className="bg-primary-dark px-4 py-2 text-center text-xs font-medium text-paper/90 sm:text-[13px]">
      <FlaskConical className="mr-1.5 inline size-3.5 text-gold" aria-hidden />
      <strong className="font-bold text-gold">DEMO MODE</strong> — payments are simulated. No real money is collected or moved.
    </div>
  );
}
