import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "./env";

/**
 * For database functions that only the server may call (named server_*).
 * They run with the public key and NO user session, and check the server
 * secret (PAYMENTS_SERVER_SECRET), which exists only on the server.
 */
export function serverSecret() {
  const secret = process.env.PAYMENTS_SERVER_SECRET;
  if (!secret) throw new Error("PAYMENTS_SERVER_SECRET is not set");
  return secret;
}

export function serverDb() {
  const { url, key } = getSupabaseEnv();
  return createSupabaseClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
