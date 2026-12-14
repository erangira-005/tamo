/**
 * Database test harness.
 *
 * Runs the real migrations in PGlite (Postgres compiled to WebAssembly, in
 * memory), with a tiny stand-in for the parts of Supabase the migrations
 * depend on: the `auth` schema, the `anon`/`authenticated` roles and the
 * `storage` schema. This lets us test Row Level Security, triggers and
 * payment functions without a running Supabase project.
 */
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export const SERVER_SECRET = "test-server-secret-that-is-at-least-32-chars";

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated;
  grant all on all tables in schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;

  create schema extensions;
  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create table auth.users (
    id uuid primary key, instance_id uuid, aud text, role text, email text,
    encrypted_password text, email_confirmed_at timestamptz,
    raw_app_meta_data jsonb, raw_user_meta_data jsonb,
    created_at timestamptz, updated_at timestamptz,
    confirmation_token text, recovery_token text, email_change_token_new text, email_change text
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant execute on function auth.uid() to anon, authenticated;

  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select string_to_array(name, '/')
  $$;
`;

export async function createTestDatabase(options: { seed?: boolean } = {}) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_STUB);

  const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(migrationsDir).sort()) {
    await db.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
  }
  await db.query("select private.set_payments_server_secret($1)", [SERVER_SECRET]);
  if (options.seed) {
    await db.exec(readFileSync(path.join(process.cwd(), "supabase", "seed.sql"), "utf8"));
  }
  return db;
}

export type TestDb = Awaited<ReturnType<typeof createTestDatabase>>;

/** Create an auth user (the profile is created by the trigger). */
export async function createUser(db: TestDb, email: string, fullName = "Test User") {
  const res = await db.query<{ id: string }>(
    `insert into auth.users (id, email, raw_user_meta_data, created_at, updated_at)
     values (gen_random_uuid(), $1, jsonb_build_object('full_name', $2::text), now(), now()) returning id`,
    [email, fullName],
  );
  return res.rows[0].id;
}

/**
 * Run SQL as an API caller, exactly like PostgREST does:
 * switch to the role and set the JWT subject, inside a transaction.
 */
export async function as<T = Record<string, unknown>>(
  db: TestDb,
  who: { role: "anon" } | { role: "authenticated"; userId: string },
  sql: string,
  params: unknown[] = [],
) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
      who.role === "authenticated" ? who.userId : "",
    ]);
    await tx.exec(`set local role ${who.role}`);
    return tx.query<T>(sql, params);
  });
}
