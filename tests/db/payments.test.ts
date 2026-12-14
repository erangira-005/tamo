/**
 * Payment workflow tests against the real database functions.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { SERVER_SECRET, as, createTestDatabase, createUser, type TestDb } from "./harness";

let db: TestDb;
let owner: string;
let earbudsId: string;
const slug = "keza-25th-birthday"; // seeded wishlist
const weddingSlug = "aline-and-eric-wedding";

type Started = { reference: string; status: string; is_new: boolean; transaction_id: string };

async function start(opts: Partial<{ slug: string; itemId: string | null; amount: number; name: string; anon: boolean; key: string; secret: string }> = {}) {
  const res = await as<{ r: Started }>(db, { role: "anon" },
    `select public.start_contribution($1, $2, $3, $4, $5, $6, $7, $8, $9, 'mtn_momo', 'mock', $10) as r`,
    [
      opts.secret ?? SERVER_SECRET, opts.slug ?? weddingSlug, opts.itemId ?? null, opts.amount ?? 10000,
      opts.name ?? "Tester", "tester@example.com", "0780000000", "Congrats", opts.anon ?? false,
      opts.key ?? randomUUID(),
    ]);
  return res.rows[0].r;
}

async function record(reference: string, status: string, eventId = randomUUID(), amount?: number) {
  const res = await as<{ r: { outcome: string; status: string } }>(db, { role: "anon" },
    `select public.record_payment_result($1, 'mock', $2, $3, $4, null, $5, null, null) as r`,
    [SERVER_SECRET, eventId, reference, status, amount ?? null]);
  return res.rows[0].r;
}

async function raised(s: string) {
  const res = await as<{ c: { raised_amount: number; contributor_count: number } }>(db, { role: "anon" },
    "select public.get_public_campaign($1) as c", [s]);
  return Number(res.rows[0].c.raised_amount);
}

beforeAll(async () => {
  db = await createTestDatabase({ seed: true });
  owner = await createUser(db, "owner@example.com");
  const res = await db.query<{ id: string }>("select id from public.campaign_items where title = 'Laptop'");
  earbudsId = res.rows[0].id; // laptop: 950,000 target, 300,000 raised
  void owner;
});

describe("starting a contribution", () => {
  it("requires the server secret (the browser cannot call it directly)", async () => {
    await expect(start({ secret: "wrong" })).rejects.toThrow(/Not allowed/);
  });

  it("creates a pending contribution and transaction", async () => {
    const before = await raised(weddingSlug);
    const s = await start();
    expect(s.status).toBe("pending");
    expect(s.reference).toMatch(/^TM-[0-9A-F]{16}$/);
    expect(await raised(weddingSlug)).toBe(before); // pending never counts
  });

  it("is idempotent: the same key returns the same transaction", async () => {
    const key = randomUUID();
    const a = await start({ key });
    const b = await start({ key });
    expect(b.reference).toBe(a.reference);
    expect(b.is_new).toBe(false);
    const n = await db.query("select count(*)::int as n from public.transactions where idempotency_key = $1", [key]);
    expect(n.rows[0]).toEqual({ n: 1 });
  });

  it("rejects invalid amounts and closed campaigns", async () => {
    await expect(start({ amount: 50 })).rejects.toThrow(/Amount/);
    await db.query("update public.campaigns set status = 'paused' where slug = 'jean-paul-engineering-degree'");
    await expect(start({ slug: "jean-paul-engineering-degree" })).rejects.toThrow(/not accepting/);
  });

  it("does not allow paying more than a wishlist item still needs", async () => {
    await expect(start({ slug, itemId: earbudsId, amount: 700_000 })).rejects.toThrow(/still needed/);
  });
});

describe("payment results", () => {
  it("success: counts towards totals and produces a receipt", async () => {
    const before = await raised(weddingSlug);
    const s = await start({ amount: 25_000 });
    const noReceiptYet = await as<{ r: unknown }>(db, { role: "anon" }, "select public.get_receipt($1) as r", [s.reference]);
    expect(noReceiptYet.rows[0].r).toBeNull(); // never show a receipt before confirmation

    const r = await record(s.reference, "successful", undefined, 25_000);
    expect(r).toMatchObject({ outcome: "updated", status: "successful" });
    expect(await raised(weddingSlug)).toBe(before + 25_000);

    const receipt = await as<{ r: { amount: number } }>(db, { role: "anon" }, "select public.get_receipt($1) as r", [s.reference]);
    expect(Number(receipt.rows[0].r.amount)).toBe(25_000);
  });

  it("failure: does not change totals", async () => {
    const before = await raised(weddingSlug);
    const s = await start({ amount: 30_000 });
    const r = await record(s.reference, "failed");
    expect(r.status).toBe("failed");
    expect(await raised(weddingSlug)).toBe(before);
  });

  it("pending: stays pending until a final result arrives", async () => {
    const s = await start({ amount: 15_000 });
    expect((await record(s.reference, "pending")).status).toBe("pending");
    expect((await record(s.reference, "successful")).status).toBe("successful");
  });

  it("ignores duplicate webhooks (same event id)", async () => {
    const before = await raised(weddingSlug);
    const s = await start({ amount: 40_000 });
    const eventId = randomUUID();
    expect((await record(s.reference, "successful", eventId)).outcome).toBe("updated");
    expect((await record(s.reference, "successful", eventId)).outcome).toBe("duplicate");
    expect(await raised(weddingSlug)).toBe(before + 40_000);
  });

  it("never overwrites a final result with a later, different event", async () => {
    const s = await start({ amount: 12_000 });
    await record(s.reference, "successful");
    const late = await record(s.reference, "failed");
    expect(late).toMatchObject({ outcome: "unchanged", status: "successful" });
  });

  it("marks a success as failed when the provider reports a different amount", async () => {
    const s = await start({ amount: 20_000 });
    const r = await record(s.reference, "successful", undefined, 2_000);
    expect(r.status).toBe("failed");
  });

  it("marks a wishlist item funded when confirmed money reaches its target", async () => {
    const remaining = 950_000 - 300_000;
    const s = await start({ slug, itemId: earbudsId, amount: remaining });
    await record(s.reference, "successful");
    const item = await db.query<{ status: string }>("select status from public.campaign_items where id = $1", [earbudsId]);
    expect(item.rows[0].status).toBe("funded");
    await expect(start({ slug, itemId: earbudsId, amount: 1000 })).rejects.toThrow(/fully funded/);
  });
});

describe("financial records are immutable", () => {
  it("cannot be updated or deleted by organizers", async () => {
    const campaignOwner = (await db.query<{ owner_id: string }>("select owner_id from public.campaigns where slug = $1", [weddingSlug])).rows[0].owner_id;
    await expect(
      as(db, { role: "authenticated", userId: campaignOwner }, "update public.contributions set amount = 1"),
    ).rejects.toThrow();
    await expect(
      as(db, { role: "authenticated", userId: campaignOwner }, "delete from public.transactions"),
    ).rejects.toThrow();
  });

  it("cannot be altered even by the database owner once confirmed", async () => {
    await expect(db.query("update public.contributions set amount = amount + 1 where status = 'successful'")).rejects.toThrow(/immutable/);
    await expect(db.query("update public.transactions set status = 'failed' where status = 'successful'")).rejects.toThrow(/Invalid payment status/);
    await expect(db.query("delete from public.contributions")).rejects.toThrow(/cannot be deleted/);
  });
});

describe("anonymous contributions and privacy settings", () => {
  it("shows 'Anonymous' instead of the contributor's name", async () => {
    const s = await start({ name: "Secret Santa", anon: true, amount: 11_111 });
    await record(s.reference, "successful");
    const res = await as<{ c: { supporters: { name: string; amount: number | null }[] } }>(db, { role: "anon" },
      "select public.get_public_campaign($1) as c", [weddingSlug]);
    const names = res.rows[0].c.supporters.map((x) => x.name);
    expect(names).not.toContain("Secret Santa");
    expect(names).toContain("Anonymous");
  });

  it("hides names and amounts when the organizer turns them off", async () => {
    await db.query("update public.campaigns set show_contributor_names = false, show_contribution_amounts = false where slug = $1", [weddingSlug]);
    const res = await as<{ c: { supporters: { name: string; amount: number | null }[] } }>(db, { role: "anon" },
      "select public.get_public_campaign($1) as c", [weddingSlug]);
    for (const s of res.rows[0].c.supporters) {
      expect(s.name).toBe("Anonymous");
      expect(s.amount).toBeNull();
    }
  });
});

describe("dashboard progress view", () => {
  it("only counts successful contributions and only for the owner", async () => {
    const weddingOwner = (await db.query<{ owner_id: string }>("select owner_id from public.campaigns where slug = $1", [weddingSlug])).rows[0].owner_id;
    const mine = await as<{ raised_amount: string; pending_count: number }>(db, { role: "authenticated", userId: weddingOwner },
      "select p.raised_amount, p.pending_count from public.campaign_progress p join public.campaigns c on c.id = p.campaign_id where c.slug = $1",
      [weddingSlug]);
    expect(Number(mine.rows[0].raised_amount)).toBe(await raised(weddingSlug));
    expect(mine.rows[0].pending_count).toBeGreaterThan(0);

    const stranger = await createUser(db, "stranger@example.com");
    const theirs = await as(db, { role: "authenticated", userId: stranger }, "select * from public.campaign_progress");
    expect(theirs.rows).toHaveLength(0);
  });
});
