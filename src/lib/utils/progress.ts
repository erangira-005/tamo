/**
 * Funding-progress calculations used by cards, campaign pages and the
 * dashboard. Only SUCCESSFUL contributions ever count as raised money.
 */

export type ContributionStatus = "pending" | "successful" | "failed" | "refunded";

export interface AmountWithStatus {
  amount: number | string;
  status: ContributionStatus;
}

/** Percentage funded, rounded down, capped between 0 and 100. */
export function fundingPercent(raised: number, target: number): number {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((raised / target) * 100)));
}

/** How much is still needed (never negative). */
export function remainingAmount(raised: number, target: number): number {
  return Math.max(0, target - raised);
}

/** Sum only confirmed (successful) contributions. */
export function sumConfirmed(contributions: AmountWithStatus[]): number {
  return contributions.reduce((total, c) => (c.status === "successful" ? total + Number(c.amount) : total), 0);
}

export interface DashboardContribution extends AmountWithStatus {
  campaign_id: string;
  contributor_name: string;
  contributor_email?: string | null;
  is_anonymous?: boolean;
}

export interface DashboardSummary {
  totalRaised: number;
  successfulCount: number;
  pendingCount: number;
  failedCount: number;
  /** Distinct contributors among successful contributions. */
  contributorCount: number;
}

/**
 * Overview numbers for the organizer dashboard.
 * Pending and failed contributions are counted separately, never as raised.
 */
export function summarizeContributions(contributions: DashboardContribution[]): DashboardSummary {
  const successful = contributions.filter((c) => c.status === "successful");
  const contributorKeys = new Set(
    successful.map((c) => (c.contributor_email ? c.contributor_email.toLowerCase() : c.contributor_name.trim().toLowerCase())),
  );
  return {
    totalRaised: sumConfirmed(contributions),
    successfulCount: successful.length,
    pendingCount: contributions.filter((c) => c.status === "pending").length,
    failedCount: contributions.filter((c) => c.status === "failed").length,
    contributorCount: contributorKeys.size,
  };
}

/** A wishlist item is funded once confirmed money reaches its target. */
export function isItemFunded(raised: number, target: number): boolean {
  return target > 0 && raised >= target;
}
