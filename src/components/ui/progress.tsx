import { cn } from "@/lib/utils";

/** Funding progress with the Imigongo zigzag woven into the filled part. */
export function ProgressBar({ percent, className, size = "md", label, onDark }: {
  percent: number; className?: string; size?: "sm" | "md" | "lg"; label?: string; onDark?: boolean;
}) {
  const value = Math.max(0, Math.min(100, percent));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={label ?? "Funding progress"}
      className={cn("w-full overflow-hidden rounded-[2px]", onDark ? "bg-white/20" : "bg-[#e9d5ca]", size === "sm" ? "h-2" : size === "lg" ? "h-4" : "h-2.5", className)}
    >
      <div
        className={cn("h-full transition-[width] duration-700", value >= 100 ? "bg-leaf" : "bg-primary")}
        style={{ width: `${value}%`, backgroundImage: "var(--zig)", backgroundPosition: "0 center" }}
      />
    </div>
  );
}
