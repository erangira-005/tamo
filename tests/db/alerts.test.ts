/**
 * Organizer alerts, reminders, MoMo number verification and phone
 * sign-in profiles (migration 0008). Runs against the real migrations.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { SERVER_SECRET, as, createTestDatabase, createUser, type TestDb } from "./harness";

let db: TestDb;
let owner: string;
let stranger: string;
const slug = "alerts-wedding";
const NUMBER = "+250781234567";

async function giveDirect() {
  const res = await as<{ r: { reference: string } }>(db, { role: "anon" },
    `select public.start_contribution($1, $2, null, 15000, 'Divine', null, '0788000000', null, false, 'mtn_momo', 'direct', $3) as r`,
    [SERVER_SECRET, slug, randomUUID()]);
  return res.rows[0].r.reference;
}

const asOwner = <T,>(sql: string, params: unknown[] = []) => as<T>(db, { role: "authenticated", userId: owner }, sql, params);

beforeAll(async () => {
  db = await createTestDatabase({ seed: false });
  owner = await createUser(db, "aline@example.com", "Aline Uwase");
  stranger = await createUser(db, "stranger@example.com", "Stranger");
  await asOwner(`insert into public.campaigns (owner_id, title, slug, campaign_type, target_amount, status, visibility, payout_method, payout_number, payout_name)
     values ($1, 'Our wedding', $2, 'event', 5000000, 'active', 'public', 'mtn_momo', $3, 'Aline Uwase')`, [owner, slug, NUMBER]);
});

describe("new gift alerts", () => {
  it("needs the server secret", async () => {
    const ref = await giveDirect();
    await expect(as(db, { role: "anon" }, "select * from public.server_gift_alert('wrong', $1)", [ref])).rejects.toThrow(/Not allowed/);
  });

  it("returns who to alert, then nothing once the alert is logged", async () => {
    const ref = await giveDirect();
    const r = await as<{ owner_id: string; payout_number: string; giver: string; amount: number; contribution_id: string; owner_email: string }>(
      db, { role: "anon" }, "select * from public.server_gift_alert($1, $2)", [SERVER_SECRET, ref]);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({ owner_id: owner, payout_number: NUMBER, giver: "Divine", owner_email: "aline@example.com" });
    await as(db, { role: "anon" }, "select public.server_log_alert($1, $2, $3, 'new_gift', 'sms', true, '')",
      [SERVER_SECRET, owner, r.rows[0].contribution_id]);
    const again = await as(db, { role: "anon" }, "select * from public.server_gift_alert($1, $2)", [SERVER_SECRET, ref]);
    expect(again.rows).toHaveLength(0);
  });

  it("is not readable by browsers directly", async () => {
    await expect(as(db, { role: "authenticated", userId: stranger }, "select * from private.alert_log")).rejects.toThrow();
  });
});

describe("daily reminders", () => {
  it("lists organizers with gifts unconfirmed for over 24 hours, once per day", async () => {
    // Payment records are immutable; switch triggers off only for this test to age the gifts.
    await db.exec("set session_replication_role = replica; update public.transactions set created_at = now() - interval '30 hours' where provider_name = 'direct'; set session_replication_role = origin;");
    const first = await as<{ owner_id: string; pending_count: number }>(db, { role: "anon" }, "select * from public.server_pending_reminders($1)", [SERVER_SECRET]);
    expect(first.rows.find((r) => r.owner_id === owner)?.pending_count).toBeGreaterThan(0);
    await as(db, { role: "anon" }, "select public.server_log_alert($1, $2, null, 'reminder', 'sms', true, '')", [SERVER_SECRET, owner]);
    const second = await as<{ owner_id: string }>(db, { role: "anon" }, "select * from public.server_pending_reminders($1)", [SERVER_SECRET]);
    expect(second.rows.find((r) => r.owner_id === owner)).toBeUndefined();
  });
});

describe("MoMo number verification", () => {
  const issue = (user: string, phone = NUMBER) =>
    as<{ code: string }>(db, { role: "anon" }, "select public.server_issue_payout_code($1, $2, $3) as code", [SERVER_SECRET, user, phone]).then((r) => r.rows[0].code);
  const verify = (code: string, phone = NUMBER, user = owner) =>
    as<{ ok: boolean }>(db, { role: "authenticated", userId: user }, "select public.verify_payout_code($1, $2) as ok", [phone, code]).then((r) => r.rows[0].ok);
  const payout = () => as<{ p: { verified: boolean } }>(db, { role: "anon" }, "select public.get_campaign_payout($1) as p", [slug]).then((r) => r.rows[0].p);

  it("starts unverified", async () => {
    expect((await payout()).verified).toBe(false);
  });

  it("can't be issued without the server secret, or for bad numbers", async () => {
    await expect(as(db, { role: "authenticated", userId: owner }, "select public.server_issue_payout_code('x', $1, $2)", [owner, NUMBER])).rejects.toThrow(/Not allowed/);
    await expect(issue(owner, "+250123")).rejects.toThrow(/MTN or Airtel/);
  });

  it("stores only a hash of the code", async () => {
    const code = await issue(owner);
    expect(code).toMatch(/^\d{6}$/);
    const rows = await db.query<{ code_hash: string }>("select code_hash from private.payout_codes where user_id = $1", [owner]);
    expect(rows.rows.every((r) => r.code_hash !== code && r.code_hash.length === 64)).toBe(true);
  });

  it("rejects a wrong code, and another user's attempt", async () => {
    const code = await issue(owner);
    const wrong = code === "000000" ? "111111" : "000000";
    expect(await verify(wrong)).toBe(false);
    await expect(verify(code, NUMBER, stranger)).rejects.toThrow(/expired|Send a new/);
  });

  it("verifies with the right code; guests then see it", async () => {
    const code = (await db.query<{ n: number }>("select count(*)::int n from private.payout_codes where user_id = $1 and created_at > now() - interval '1 hour'", [owner])).rows[0].n >= 3
      ? null : await issue(owner);
    // Three codes per hour at most; if the limit was reached above, clear it for this test.
    const fresh = code ?? (await db.query("delete from private.payout_codes where user_id = $1", [owner]), await issue(owner));
    expect(await verify(fresh)).toBe(true);
    expect((await payout()).verified).toBe(true);
    const own = await asOwner<{ v: boolean }>("select public.payout_number_verified($1) as v", [NUMBER]);
    expect(own.rows[0].v).toBe(true);
  });

  it("limits codes to three an hour", async () => {
    await db.query("delete from private.payout_codes where user_id = $1", [stranger]);
    await issue(stranger, "+250731234567");
    await issue(stranger, "+250731234567");
    await issue(stranger, "+250731234567");
    await expect(issue(stranger, "+250731234567")).rejects.toThrow(/Too many/);
  });

  it("locks after five wrong tries", async () => {
    await db.query("delete from private.payout_codes where user_id = $1", [stranger]);
    const code = await issue(stranger, "+250791234567");
    const wrong = code === "999999" ? "888888" : "999999";
    for (let i = 0; i < 5; i++) expect(await verify(wrong, "+250791234567", stranger)).toBe(false);
    await expect(verify(code, "+250791234567", stranger)).rejects.toThrow(/Too many wrong tries/);
  });

  it("can't be written to directly", async () => {
    await expect(as(db, { role: "authenticated", userId: stranger },
      "insert into public.verified_payout_numbers (user_id, phone) values ($1, '+250721234567')", [stranger])).rejects.toThrow();
  });

  it("counts a number the user signed in with by SMS", async () => {
    const id = randomUUID();
    await db.query(`insert into auth.users (id, phone, phone_confirmed_at, raw_user_meta_data, created_at, updated_at)
                    values ($1, '250722222222', now(), '{"full_name":"Eric"}', now(), now())`, [id]);
    const profile = await db.query<{ phone: string; full_name: string; email: string | null }>("select phone, full_name, email from public.profiles where id = $1", [id]);
    expect(profile.rows[0]).toMatchObject({ phone: "+250722222222", full_name: "Eric", email: null });
    const v = await as<{ v: boolean }>(db, { role: "authenticated", userId: id }, "select public.payout_number_verified('+250722222222') as v");
    expect(v.rows[0].v).toBe(true);
  });
});
