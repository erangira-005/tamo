/* Your Supabase project's address and public key.
   Find both in Supabase → Project Settings → API (or "Connect" → App Frameworks):
   - Project URL                 -> SUPABASE_URL
   - anon / publishable key      -> SUPABASE_ANON_KEY

   The anon (publishable) key is SAFE to put here: it is meant to be public,
   and the database's security rules decide what it can do.
   NEVER put the service_role / secret key in this file or anywhere in public/. */

window.TAMO_CONFIG = {
  SUPABASE_URL: 'https://gwfcwjafouetrxhazefj.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_b16b2UsQVIEeQZVgjf9Mkw_1gGIBsnf',

  // false = test mode: no real money moves and the site says so.
  // Set to true only once a real payment provider is connected.
  PAYMENTS_LIVE: false,
};
