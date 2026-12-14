import { describe, expect, it } from "vitest";
import { formatMoney, parseAmount } from "@/lib/utils/money";
import { fundingPercent, isItemFunded, remainingAmount, summarizeContributions } from "@/lib/utils/progress";
import { toCsv } from "@/lib/utils/csv";
import { slugify } from "@/lib/utils";
import { signPayload, verifySignature } from "@/lib/payments/signature";
import { campaignFormSchema, computeCampaignTarget } from "@/lib/validations/campaign";
import { checkoutSchema } from "@/lib/validations/checkout";
import { registerSchema, safeNextPath } from "@/lib/validations/auth";

describe("money", () => {
  it("formats whole francs", () => expect(formatMoney(8450000)).toBe("RWF 8,450,000"));
  it("parses what people type", () => {
    expect(parseAmount("20,000")).toBe(20000);
    expect(parseAmount("20 000 RWF")).toBe(20000);
    expect(parseAmount("12.5")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
  });
});

describe("funding progress", () => {
  it("calculates percent, capped and floored", () => {
    expect(fundingPercent(8450000, 20000000)).toBe(42);
    expect(fundingPercent(25000, 20000)).toBe(100);
    expect(fundingPercent(10, 0)).toBe(0);
  });
  it("never returns a negative remaining amount", () => {
    expect(remainingAmount(300, 1000)).toBe(700);
    expect(remainingAmount(1200, 1000)).toBe(0);
  });
  it("marks items funded at the target", () => {
    expect(isItemFunded(180000, 180000)).toBe(true);
    expect(isItemFunded(179999, 180000)).toBe(false);
  });
});

describe("dashboard financial calculations", () => {
  const rows = [
    { campaign_id: "a", contributor_name: "Grace", amount: 10000, status: "successful" as const },
    { campaign_id: "a", contributor_name: "grace ", amount: 5000, status: "successful" as const },
    { campaign_id: "a", contributor_name: "Olivier", amount: 99999, status: "pending" as const },
    { campaign_id: "b", contributor_name: "Diane", amount: 50000, status: "failed" as const },
    { campaign_id: "b", contributor_name: "Eric", amount: "20000", status: "successful" as const },
  ];
  it("counts only successful contributions as raised", () => {
    const s = summarizeContributions(rows);
    expect(s.totalRaised).toBe(35000);
    expect(s.successfulCount).toBe(3);
    expect(s.pendingCount).toBe(1);
    expect(s.failedCount).toBe(1);
    expect(s.contributorCount).toBe(2); // Grace twice counts once
  });
});

describe("campaign validation", () => {
  const base = {
    campaign_type: "wishlist" as const, title: "Keza's birthday", description: "A wishlist for my 25th birthday celebration.",
    visibility: "public" as const, show_contributor_names: true, show_contribution_amounts: true, publish: false,
    items: [{ title: "Laptop", target_amount: 950000 }, { title: "Earbuds", target_amount: "180000" }],
  };
  it("accepts a valid wishlist and sums the target from items", () => {
    const r = campaignFormSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(computeCampaignTarget(r.data)).toBe(1130000);
  });
  it("requires at least one wishlist item", () => {
    expect(campaignFormSchema.safeParse({ ...base, items: [] }).success).toBe(false);
  });
  it("requires a target for personal goals", () => {
    expect(campaignFormSchema.safeParse({ ...base, campaign_type: "personal_goal", items: [] }).success).toBe(false);
    expect(campaignFormSchema.safeParse({ ...base, campaign_type: "personal_goal", items: [], target_amount: 3500000 }).success).toBe(true);
  });
  it("rejects past deadlines", () => {
    expect(campaignFormSchema.safeParse({ ...base, deadline: "2020-01-01T00:00:00Z" }).success).toBe(false);
  });
});

describe("checkout validation", () => {
  const ok = { slug: "keza-25th-birthday", campaign_item_id: null, amount: 5000, contributor_name: "Ange", is_anonymous: false, payment_method: "mtn_momo", contributor_phone: "078 123 4567", idempotency_key: "abcdefghijklmnop" };
  it("accepts a valid MoMo contribution", () => expect(checkoutSchema.safeParse(ok).success).toBe(true));
  it("requires a Rwandan phone number for mobile money", () => expect(checkoutSchema.safeParse({ ...ok, contributor_phone: "12345" }).success).toBe(false));
  it("doesn't need a phone for cards", () => expect(checkoutSchema.safeParse({ ...ok, payment_method: "card", contributor_phone: "" }).success).toBe(true));
  it("enforces the minimum amount", () => expect(checkoutSchema.safeParse({ ...ok, amount: 50 }).success).toBe(false));
});

describe("auth", () => {
  it("requires matching, reasonably strong passwords", () => {
    const base = { full_name: "Aline", email: "aline@example.com", password: "kigali2026", confirm_password: "kigali2026", accept_terms: true };
    expect(registerSchema.safeParse(base).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, confirm_password: "other2026" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "short", confirm_password: "short" }).success).toBe(false);
  });
  it("blocks open redirects after login", () => {
    expect(safeNextPath("/dashboard/campaigns")).toBe("/dashboard/campaigns");
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
  });
});

describe("security helpers", () => {
  it("verifies webhook signatures and rejects old ones", () => {
    const body = '{"a":1}';
    const now = Math.floor(Date.now() / 1000);
    expect(verifySignature(body, signPayload(body, "secret-123", now), "secret-123", now)).toBe(true);
    expect(verifySignature(body, signPayload(body, "secret-123", now - 3600), "secret-123", now)).toBe(false);
    expect(verifySignature(body, signPayload(body, "other", now), "secret-123", now)).toBe(false);
  });
  it("neutralises spreadsheet formulas in CSV exports", () => {
    expect(toCsv(["Name"], [["=HYPERLINK(\"x\")"]])).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it("makes URL-safe slugs", () => expect(slugify("Aline & Éric's Wedding!")).toBe("aline-eric-s-wedding"));
});

describe("dates", () => {
  it("shows times in Rwanda (UTC+2), not server time", async () => {
    const { formatDateTime } = await import("@/lib/utils");
    expect(formatDateTime("2026-12-14T17:15:00Z")).toContain("19:15");
  });
});
