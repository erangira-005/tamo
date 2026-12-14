/**
 * Row Level Security and guard-trigger tests.
 * These run against the real migrations (see harness.ts).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { as, createTestDatabase, createUser, type TestDb } from "./harness";

let db: TestDb;
let alice: string; // organizer
let bob: string; // another organizer
let aliceCampaignId: string;

async function createCampaign(userId: string, slug: string, extra: Record<string, unknown> = {}) {
  const fields = {
    title: "Test campaign",
    slug,
    campaign_type: "event",
    target_amount: 1_000_000,
    status: "active",
    visibility: "public",
    ...extra,
  };
  const cols = Object.keys(fields);
  const res = await as<{ id: string }>(
    db,
    { role: "authenticated", userId },
    `insert into public.campaigns (owner_id, ${cols.join(", ")})
     values ($1, ${cols.map((_, i) => `$${i + 2}`).join(", ")}) returning id`,
    [userId, ...Object.values(fields)],
  );
  return res.rows[0].id;
}

beforeAll(async () => {
  db = await createTestDatabase({ seed: true });
  alice = await createUser(db, "alice@example.com", "Alice");
  bob = await createUser(db, "bob@example.com", "Bob");
  aliceCampaignId = await createCampaign(alice, "alice-wedding");
});

describe("registration", () => {
  it("creates an organizer profile for each new user", async () => {
    const res = await db.query<{ role: string; full_name: string }>(
      "select role, full_name from public.profiles where id = $1",
      [alice],
    );
    expect(res.rows[0]).toEqual({ role: "organizer", full_name: "Alice" });
  });

  it("does not let a user make themselves an admin", async () => {
    await expect(
      as(db, { role: "authenticated", userId: alice }, "update public.profiles set role = 'admin' where id = $1", [alice]),
    ).rejects.toThrow();
    const res = await db.query<{ role: string }>("select role from public.profiles where id = $1", [alice]);
    expect(res.rows[0].role).toBe("organizer");
  });

  it("lets a user update their own name but not someone else's", async () => {
    await as(db, { role: "authenticated", userId: alice }, "update public.profiles set full_name = 'Alice U.' where id = $1", [alice]);
    const other = await as(db, { role: "authenticated", userId: alice },
      "update public.profiles set full_name = 'Hacked' where id = $1 returning id", [bob]);
    expect(other.rows).toHaveLength(0);
  });
});

describe("campaign ownership", () => {
  it("lets the owner read and edit their campaign", async () => {
    const res = await as(db, { role: "authenticated", userId: alice },
      "update public.campaigns set title = 'Our wedding' where id = $1 returning title", [aliceCampaignId]);
    expect(res.rows).toEqual([{ title: "Our wedding" }]);
  });

  it("hides another organizer's campaign management data", async () => {
    const read = await as(db, { role: "authenticated", userId: bob },
      "select id from public.campaigns where id = $1", [aliceCampaignId]);
    expect(read.rows).toHaveLength(0);
    const edit = await as(db, { role: "authenticated", userId: bob },
      "update public.campaigns set title = 'Hacked' where id = $1 returning id", [aliceCampaignId]);
    expect(edit.rows).toHaveLength(0);
  });

  it("does not let a user create a campaign owned by someone else", async () => {
    await expect(
      as(db, { role: "authenticated", userId: bob },
        `insert into public.campaigns (owner_id, title, slug, campaign_type, target_amount)
         values ($1, 'Fake', 'fake-campaign', 'event', 1000)`, [alice]),
    ).rejects.toThrow();
  });

  it("does not let an organizer suspend, verify or mark demo", async () => {
    for (const change of ["status = 'suspended'", "verification_status = 'verified'", "is_demo = true"]) {
      await expect(
        as(db, { role: "authenticated", userId: alice }, `update public.campaigns set ${change} where id = $1`, [aliceCampaignId]),
      ).rejects.toThrow();
    }
  });

  it("keeps the slug fixed once published", async () => {
    await expect(
      as(db, { role: "authenticated", userId: alice }, "update public.campaigns set slug = 'new-slug' where id = $1", [aliceCampaignId]),
    ).rejects.toThrow(/link cannot change/);
  });

  it("only allows items that match the campaign type", async () => {
    await expect(
      as(db, { role: "authenticated", userId: alice },
        `insert into public.campaign_items (campaign_id, title, item_type, target_amount) values ($1, 'TV', 'wishlist_item', 100000)`,
        [aliceCampaignId]),
    ).rejects.toThrow(/does not match/);
    const ok = await as(db, { role: "authenticated", userId: alice },
      `insert into public.campaign_items (campaign_id, title, item_type, target_amount) values ($1, 'Venue', 'expense_category', 500000) returning id`,
      [aliceCampaignId]);
    expect(ok.rows).toHaveLength(1);
  });

  it("does not let other users add items to my campaign", async () => {
    await expect(
      as(db, { role: "authenticated", userId: bob },
        `insert into public.campaign_items (campaign_id, title, item_type, target_amount) values ($1, 'X', 'expense_category', 1000)`,
        [aliceCampaignId]),
    ).rejects.toThrow();
  });
});

describe("public visibility", () => {
  it("blocks anonymous visitors from reading tables directly", async () => {
    for (const table of ["campaigns", "contributions", "transactions", "profiles"]) {
      await expect(as(db, { role: "anon" }, `select * from public.${table} limit 1`)).rejects.toThrow(/permission denied/);
    }
  });

  it("shows public and unlisted active campaigns, but not drafts or private ones", async () => {
    await createCampaign(alice, "alice-draft", { status: "draft" });
    await createCampaign(alice, "alice-private", { visibility: "private" });
    await createCampaign(alice, "alice-unlisted", { visibility: "unlisted" });

    const get = async (slug: string) =>
      (await as<{ c: unknown }>(db, { role: "anon" }, "select public.get_public_campaign($1) as c", [slug])).rows[0].c;
    expect(await get("alice-wedding")).not.toBeNull();
    expect(await get("alice-unlisted")).not.toBeNull();
    expect(await get("alice-draft")).toBeNull();
    expect(await get("alice-private")).toBeNull();

    // The owner can preview their own draft
    const own = await as<{ c: unknown }>(db, { role: "authenticated", userId: alice },
      "select public.get_public_campaign('alice-draft') as c");
    expect(own.rows[0].c).not.toBeNull();
  });

  it("lists only PUBLIC campaigns on the explore page", async () => {
    const res = await as<{ list: { slug: string }[] }>(db, { role: "anon" }, "select public.list_public_campaigns() as list");
    const slugs = res.rows[0].list.map((c) => c.slug);
    expect(slugs).toContain("alice-wedding");
    expect(slugs).not.toContain("alice-unlisted");
    expect(slugs).not.toContain("alice-private");
    expect(slugs).not.toContain("alice-draft");
  });

  it("never exposes contributor emails or phone numbers", async () => {
    const res = await as<{ c: unknown }>(db, { role: "anon" }, "select public.get_public_campaign('aline-and-eric-wedding') as c");
    const json = JSON.stringify(res.rows[0].c);
    expect(json).not.toMatch(/contributor_email|contributor_phone|@/);
  });
});

describe("admin access", () => {
  it("rejects admin functions for normal users", async () => {
    await expect(as(db, { role: "authenticated", userId: alice }, "select public.admin_overview()")).rejects.toThrow(/Administrator/);
    await expect(
      as(db, { role: "authenticated", userId: alice }, "select public.admin_set_campaign_status($1, 'suspended')", [aliceCampaignId]),
    ).rejects.toThrow(/Administrator/);
  });

  it("lets an admin suspend a campaign, which hides it and blocks the owner", async () => {
    const admin = await createUser(db, "admin@example.com", "Admin");
    await db.query("update public.profiles set role = 'admin' where id = $1", [admin]); // done in the SQL editor
    const target = await createCampaign(bob, "bob-suspicious");

    await as(db, { role: "authenticated", userId: admin }, "select public.admin_set_campaign_status($1, 'suspended', 'test')", [target]);
    const pub = await as<{ c: unknown }>(db, { role: "anon" }, "select public.get_public_campaign('bob-suspicious') as c");
    expect(pub.rows[0].c).toBeNull();
    await expect(
      as(db, { role: "authenticated", userId: bob }, "update public.campaigns set status = 'active' where id = $1", [target]),
    ).rejects.toThrow(/suspended/);

    const overview = await as<{ o: Record<string, number> }>(db, { role: "authenticated", userId: admin }, "select public.admin_overview() as o");
    expect(Number(overview.rows[0].o.successful_volume_real)).toBe(0); // demo money is never counted as real
    expect(Number(overview.rows[0].o.successful_volume_demo)).toBe(8450000 + 655000 + 1240000 + 1370000);
  });
});

describe("signed-in users have the table privileges the app needs", () => {
  it("can read their profile, campaigns, contributions and notifications", async () => {
    const user = await createUser(db, "privileges@example.com");
    for (const table of ["profiles", "campaigns", "campaign_items", "contributions", "transactions", "notifications", "campaign_progress"]) {
      await expect(as(db, { role: "authenticated", userId: user }, `select * from public.${table} limit 1`)).resolves.toBeDefined();
    }
  });

  it("cannot truncate financial tables", async () => {
    const user = await createUser(db, "truncate@example.com");
    await expect(as(db, { role: "authenticated", userId: user }, "truncate public.contributions")).rejects.toThrow();
  });
});
