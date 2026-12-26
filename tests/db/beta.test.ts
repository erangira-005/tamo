/**
 * Beta launch features: direct-to-organizer payments, thank-yous, stats,
 * demo hiding. Runs against the real migrations (see harness.ts).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { SERVER_SECRET, as, createTestDatabase, createUser, type TestDb } from "./harness";

let db: TestDb;
let owner: string;
let stranger: string;
const slug = "beta-wedding";

async function startDirect(amount = 20000, provider = "direct") {
  const res = await as<{ r: { reference: string; transaction_id: string } }>(db, { role: "anon" },
    `select public.start_contribution($1, $2, null, $3, 'Claudine', null, '0781234567', 'Congrats', false, 'mtn_momo', $4, $5) as r`,
    [SERVER_SECRET, slug, amount, provider, randomUUID()]);
  const contribution = await db.query<{ contribution_id: string }>("select contribution_id from public.transactions where provider_reference = $1", [res.rows[0].r.reference]);
  return { reference: res.rows[0].r.reference, contributionId: contribution.rows[0].contribution_id };
}

async function raised() {
  const r = await as<{ c: { raised_amount: number } }>(db, { role: "anon" }, "select public.get_public_campaign($1) as c", [slug]);
  return Number(r.rows[0].c.raised_amount);
}

const confirm = (userId: string, contributionId: string, received: boolean) =>
  as<{ r: { outcome: string; status: string } }>(db, { role: "authenticated", userId },
    "select public.confirm_direct_contribution($1, $2) as r", [contributionId, received]).then((r) => r.rows[0].r);

beforeAll(async () => {
  db = await createTestDatabase({ seed: true });
  owner = await createUser(db, "organizer@example.com", "Organizer");
  stranger = await createUser(db, "stranger@example.com", "Stranger");
  await as(db, { role: "authenticated", userId: owner },
    `insert into public.campaigns (owner_id, title, slug, campaign_type, target_amount, status, visibility, payout_method, payout_number, payout_name)
     values ($1, 'Beta wedding', $2, 'event', 5000000, 'active', 'public', 'mtn_momo', '+250781234567', 'Aline Uwase')`, [owner, slug]);
});

describe("direct payments", () => {
  it("shows payout details only for campaigns accepting contributions", async () => {
    const r = await as<{ p: { number: string; name: string } }>(db, { role: "anon" }, "select public.get_campaign_payout($1) as p", [slug]);
    expect(r.rows[0].p).toMatchObject({ number: "+250781234567", name: "Aline Uwase" });
  });

  it("rejects badly formatted payout numbers", async () => {
    await expect(as(db, { role: "authenticated", userId: owner },
      "update public.campaigns set payout_number = '12345' where slug = $1", [slug])).rejects.toThrow();
  });

  it("stays pending and notifies the organizer until confirmed", async () => {
    const before = await raised();
    await startDirect();
    expect(await raised()).toBe(before);
    const n = await db.query<{ n: number }>("select count(*)::int as n from public.notifications where user_id = $1 and notification_type = 'confirm_payment'", [owner]);
    expect(n.rows[0].n).toBeGreaterThan(0);
  });

  it("counts once the organizer confirms it was received", async () => {
    const before = await raised();
    const { contributionId, reference } = await startDirect(30000);
    expect(await confirm(owner, contributionId, true)).toMatchObject({ outcome: "updated", status: "successful" });
    expect(await raised()).toBe(before + 30000);
    const receipt = await as<{ r: unknown }>(db, { role: "anon" }, "select public.get_receipt($1) as r", [reference]);
    expect(receipt.rows[0].r).not.toBeNull();
    // confirming again changes nothing
    expect((await confirm(owner, contributionId, false)).outcome).toBe("unchanged");
  });

  it("does not count a payment the organizer did not receive", async () => {
    const before = await raised();
    const { contributionId } = await startDirect(40000);
    expect((await confirm(owner, contributionId, false)).status).toBe("failed");
    expect(await raised()).toBe(before);
  });

  it("only lets the campaign owner confirm", async () => {
    const { contributionId } = await startDirect();
    await expect(confirm(stranger, contributionId, true)).rejects.toThrow(/Only the organizer/);
    await expect(as(db, { role: "anon" }, "select public.confirm_direct_contribution($1, true)", [contributionId])).rejects.toThrow();
  });

  it("cannot be used to confirm non-direct payments", async () => {
    const { contributionId } = await startDirect(20000, "mock");
    await expect(confirm(owner, contributionId, true)).rejects.toThrow(/Only direct payments/);
  });

  it("marks direct payments as real (not demo)", async () => {
    const { reference } = await startDirect();
    const t = await db.query<{ is_demo: boolean }>("select is_demo from public.transactions where provider_reference = $1", [reference]);
    expect(t.rows[0].is_demo).toBe(false);
  });
});

describe("thank-yous", () => {
  it("lets the owner mark confirmed contributions as thanked, and nobody else", async () => {
    const { contributionId } = await startDirect(15000);
    // not yet confirmed: can't be thanked
    await expect(as(db, { role: "authenticated", userId: owner }, "insert into public.contribution_thanks (contribution_id) values ($1)", [contributionId])).rejects.toThrow();
    await confirm(owner, contributionId, true);
    await as(db, { role: "authenticated", userId: owner }, "insert into public.contribution_thanks (contribution_id) values ($1)", [contributionId]);
    await expect(as(db, { role: "authenticated", userId: stranger }, "insert into public.contribution_thanks (contribution_id) values ($1)", [contributionId])).rejects.toThrow();
    const seen = await as(db, { role: "authenticated", userId: stranger }, "select * from public.contribution_thanks");
    expect(seen.rows).toHaveLength(0);
  });
});

describe("visits and shares", () => {
  it("counts visitors and shares, but not the organizer's own visits", async () => {
    await as(db, { role: "anon" }, "select public.track_campaign_event($1, 'view')", [slug]);
    await as(db, { role: "anon" }, "select public.track_campaign_event($1, 'view')", [slug]);
    await as(db, { role: "anon" }, "select public.track_campaign_event($1, 'share')", [slug]);
    await as(db, { role: "authenticated", userId: owner }, "select public.track_campaign_event($1, 'view')", [slug]);
    const r = await as<{ views: number; shares: number }>(db, { role: "authenticated", userId: owner },
      "select sum(views)::int as views, sum(shares)::int as shares from public.campaign_daily_stats");
    expect(r.rows[0]).toEqual({ views: 2, shares: 1 });
    const other = await as(db, { role: "authenticated", userId: stranger }, "select * from public.campaign_daily_stats");
    expect(other.rows).toHaveLength(0);
  });
});

describe("demo campaigns", () => {
  it("can be left out of public listings", async () => {
    const all = await as<{ l: { slug: string }[] }>(db, { role: "anon" }, "select public.list_public_campaigns(null, null, 60, true) as l");
    const real = await as<{ l: { slug: string }[] }>(db, { role: "anon" }, "select public.list_public_campaigns(null, null, 60, false) as l");
    expect(all.rows[0].l.map((c) => c.slug)).toContain("aline-and-eric-wedding");
    expect(real.rows[0].l.map((c) => c.slug)).not.toContain("aline-and-eric-wedding");
    expect(real.rows[0].l.map((c) => c.slug)).toContain(slug);
  });
});
