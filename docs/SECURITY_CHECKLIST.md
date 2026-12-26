# Security checklist

✅ done · ⚠️ partly done / needs attention · ❌ not done (required before launch)

## Secrets and keys
- ✅ No service-role or secret key is used anywhere in the app. Only the publishable key is used, and RLS decides access.
- ✅ `PAYMENTS_SERVER_SECRET` and `MOCK_WEBHOOK_SECRET` are server-only. The database stores only the secret's SHA-256 hash.
- ✅ `.env.local` is git-ignored, and `.env.example` contains placeholders only.
- ❌ Rotate both secrets before launch, and store them only in Vercel's environment settings.

## Accounts and access
- ✅ Passwords are handled by Supabase Auth (hashed). The app never stores them.
- ✅ Sessions use secure cookies, refreshed by `src/proxy.ts`. Sign-out is POST-only.
- ✅ Every dashboard and admin page and action checks the user on the server (`requireUser` / `requireAdmin`).
- ✅ Row Level Security is on for every table. Organizers can only access their own data (tested).
- ✅ Users can't change their own role (column grants + trigger, tested). Admins are set via SQL only.
- ✅ Login redirects only go to our own pages (no open redirects, tested).
- ⚠️ Turn on **Leaked password protection** in Supabase → Authentication (flagged by the Supabase advisor; may need a paid plan).
- ❌ Turn **Confirm email** back on and configure a custom SMTP sender.
- ❌ Consider two-factor authentication for admin accounts.

## Payments
- ✅ The browser never decides payment outcomes. Status always comes from the database.
- ✅ Payment state changes require the server secret.
- ✅ Webhooks are verified with an HMAC signature and timestamp. Unverified webhooks get 401 (tested).
- ✅ Idempotency keys prevent double charges, and duplicate webhooks are ignored (tested).
- ✅ Confirmed records are immutable: no deletes, no amount changes, no backwards status changes (tested).
- ✅ Pending and failed payments never count as raised (tested).
- ✅ No PINs or card data are stored. Settlement profiles store provider references only.
- ✅ Demo and real money are flagged and reported separately.
- ❌ No real provider yet. See PAYMENT_INTEGRATION.md for the regulatory steps.

## Beta (direct payments)
- ✅ Only the list's owner can confirm or reject a direct payment, once, and only while pending (tested).
- ✅ Example lists can't receive real money outside demo mode (page and API both refuse).
- ✅ Payout numbers are validated as Rwandan mobile numbers; confirmations are audit-logged.
- ⚠️ A dishonest organizer could confirm money that never arrived, or reject money that did. This only affects their own list, but consider showing guests a "contact the organizer" option and handling reports quickly.
- ⚠️ Visit and share counts can be inflated by a determined visitor; they're for encouragement, not for money decisions.

## Input, output and files
- ✅ All input is validated on the server with zod, and the database adds CHECK constraints.
- ✅ No raw SQL is built from user input (supabase-js parameterises; database functions use typed parameters).
- ✅ React escapes all output, and no user content is rendered as HTML.
- ✅ CSV export neutralises spreadsheet formulas.
- ✅ Uploads: own folder only, 5 MB maximum, JPG/PNG/WebP only (enforced by Storage).
- ✅ Contributor emails and phone numbers are never shown publicly. Organizers see a guest's phone only for direct payments, to match them (the guest is told).
- ✅ Security headers: `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- ⚠️ No Content-Security-Policy yet. Add one once the payment provider's script domains are known.

## Abuse and monitoring
- ⚠️ Rate limits exist on login, registration, reset, checkout, status checks and reports, but they're in memory, per server instance. Move them to Upstash Redis or Vercel WAF before launch.
- ✅ Financial, moderation and campaign status events are written to `audit_logs` (append-only).
- ✅ Reporting and suspension of campaigns work.
- ❌ No error monitoring (e.g. Sentry) or alerting on failed webhooks yet.
- ❌ No CAPTCHA on registration or checkout yet. Consider Turnstile if spam appears.

## Supabase advisor notes
The advisor warns that some `SECURITY DEFINER` functions are callable by `anon` and `authenticated`. This is **intentional**: they're the only public entry points, and each has its own checks (visibility rules, server secret, or `is_admin()`). Review this list whenever a new function is added.

## Legal and privacy
- ❌ Privacy policy and Terms are placeholders and need legal review (Rwanda Law No. 058/2021).
- ❌ Data-retention policy, and a process for data-deletion requests.
- ❌ Refund and dispute procedures.
