import { ProgressBar } from "@/components/ui/progress";
import { formatMoney } from "@/lib/utils/money";
import { fundingPercent } from "@/lib/utils/progress";

export function FundingSummary({ raised, target, currency, contributors }: { raised: number; target: number; currency: string; contributors: number }) {
  const percent = fundingPercent(raised, target);
  return (
    <div>
      <p className="figure text-3xl font-extrabold text-primary sm:text-[34px]">{formatMoney(raised, currency)}</p>
      <p className="mt-1 text-sm text-muted">
        raised of <span className="figure font-semibold text-ink">{formatMoney(target, currency)}</span> goal
      </p>
      <ProgressBar percent={percent} size="lg" className="mt-4" />
      <div className="mt-3 flex justify-between text-sm">
        <span><strong className="figure">{percent}%</strong> <span className="text-muted">funded</span></span>
        <span><strong className="figure">{contributors}</strong> <span className="text-muted">{contributors === 1 ? "contributor" : "contributors"}</span></span>
      </div>
    </div>
  );
}
