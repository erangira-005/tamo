import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

export function StatCard({ label, value, hint, icon: Icon, highlight }: { label: string; value: string; hint?: string; icon: LucideIcon; highlight?: boolean }) {
  return (
    <Card className={highlight ? "border-primary bg-primary text-paper" : ""}>
      <div className="p-5">
        <div className="flex items-center justify-between">
          <p className={`text-sm font-medium ${highlight ? "text-paper/75" : "text-muted"}`}>{label}</p>
          <Icon className={`size-5 ${highlight ? "text-gold" : "text-primary/60"}`} aria-hidden />
        </div>
        <p className="figure mt-3 text-2xl font-extrabold sm:text-[26px]">{value}</p>
        {hint && <p className={`mt-1 text-xs ${highlight ? "text-paper/70" : "text-muted"}`}>{hint}</p>}
      </div>
    </Card>
  );
}
