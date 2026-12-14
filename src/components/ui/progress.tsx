import { cn } from "@/lib/utils";

export function ProgressBar({ percent, className, size = "md", label }: { percent: number; className?: string; size?: "sm" | "md" | "lg"; label?: string }) {
  const value = Math.max(0, Math.min(100, percent));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={label ?? "Funding progress"}
      className={cn("w-full overflow-hidden rounded-full bg-sage", size === "sm" ? "h-1.5" : size === "lg" ? "h-3" : "h-2", className)}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-700", value >= 100 ? "bg-success" : "bg-primary")}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}
