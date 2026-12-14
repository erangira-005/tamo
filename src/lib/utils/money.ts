/**
 * Money helpers. All amounts are integers in the currency's smallest unit
 * (for RWF that is simply francs). Never use floating-point maths on money.
 */

export function formatMoney(amount: number | bigint | string | null | undefined, currency = "RWF"): string {
  const value = Number(amount ?? 0);
  return `${currency} ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)}`;
}

/** Short form for tight spaces: RWF 8.4M, RWF 650K */
export function formatMoneyCompact(amount: number | string | null | undefined, currency = "RWF"): string {
  const value = Number(amount ?? 0);
  return `${currency} ${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;
}

/**
 * Parse what a person typed ("20,000", "20 000", "20000 RWF") into a whole
 * number. Returns null if it isn't a positive whole amount.
 */
export function parseAmount(input: string | number): number | null {
  if (typeof input === "number") return Number.isSafeInteger(input) && input > 0 ? input : null;
  const digits = input.replace(/[\s,]|rwf/gi, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}
