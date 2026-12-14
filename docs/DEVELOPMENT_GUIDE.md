# Development guide

This guide explains how Tamo is put together and where to find things. Read it with the code open beside you.

## 1. The big picture

```
 Browser (phone or laptop)
   │  pages are rendered by Next.js on the server, then become interactive
   ▼
 Next.js app (Vercel)
   ├─ Server Components    read data for pages
   ├─ Server Actions       handle form submissions (create campaign, settings…)
   ├─ Route Handlers /api  checkout, payment status, provider webhooks
   └─ src/proxy.ts         refreshes the login session on every request
   │
   │  supabase-js (the PUBLIC key + the user's login cookie)
   ▼
 Supabase
   ├─ Auth       accounts, passwords, email links
   ├─ Postgres   tables + Row Level Security + database functions
   └─ Storage    uploaded images
```

The most important idea is that **the database protects itself.** Every query from the app runs either as the signed-in user or as an anonymous visitor. Row Level Security (RLS) policies and guard triggers decide what each one may do. So even if the app has a bug, one organizer can't read another organizer's contributions, nobody can make themselves an admin, and nobody can edit a confirmed payment.

## 2. Folder map

```
src/
  app/                       routes (each folder = a URL)
    (public)/                pages with the site header + footer
      page.tsx               homepage  /
      explore/               /explore
      campaign/[slug]/       public campaign page  /campaign/aline-and-eric-wedding
      [page]/                /about /help /contact /privacy /terms /payments
    (focus)/                 minimal layout: checkout and payment results
      campaign/[slug]/checkout/
      payment/success|failed|pending/
    (auth)/                  /login /register /forgot-password /reset-password
      actions.ts             server actions that call Supabase Auth
    auth/confirm, auth/signout   email-link landing + sign-out
    dashboard/               organizer area (protected)
      campaigns/actions.ts   create/update/publish/pause/archive campaigns
    admin/                   admin area (protected, admins only)
    api/                     checkout, payment status, webhooks
  components/
    ui/                      buttons, inputs, cards, dialogs… (reusable)
    layout/                  header, footer, logo, demo banner
    campaigns/               campaign cards, progress, share buttons…
    checkout/                the checkout flow
    dashboard/               wizard, image upload, stat cards…
  config/
    brand.ts                 ← name, tagline, colours (change branding here)
    site.ts                  site URL, payment mode, amount limits
  lib/
    supabase/                Supabase clients for server and browser
    payments/                payment workflow + providers (see PAYMENT_INTEGRATION.md)
    data/                    functions that load data for pages
    validations/             zod schemas (shared by browser and server)
    utils/                   money, progress, CSV, slugs, dates
    auth.ts                  requireUser(), requireAdmin()
    rate-limit.ts
  types/
    database.ts              TypeScript types generated from the database
    index.ts                 app-level types
  proxy.ts                   session refresh + early redirect for /dashboard
supabase/
  migrations/                the database, in order (0001 … 0005)
  seed.sql                   demo campaigns (fictional)
tests/
  unit/                      business logic tests
  db/                        real database tests (RLS, payments)
  e2e/                       Playwright browser tests
```

## 3. How a page gets its data

Take `/campaign/aline-and-eric-wedding` as an example:

1. `app/(public)/campaign/[slug]/page.tsx` is a **Server Component**. It runs on the server.
2. It calls `getPublicCampaign(slug)` in `lib/data/public.ts`.
3. That calls the database function `get_public_campaign(slug)` through `supabase.rpc(...)`.
4. The database function checks visibility (drafts and private campaigns return nothing to strangers), applies the privacy settings (anonymous names, hidden amounts), and returns only safe fields. It never returns emails or phone numbers.
5. The page renders HTML with that data and sends it to the browser.

Dashboard pages work the same way, but they read tables directly (`supabase.from("campaigns")...`). RLS filters the rows down to the signed-in organizer's own data.

## 4. How authentication works

- **Registering** (`app/(auth)/actions.ts → register`) calls `supabase.auth.signUp`. Supabase stores a hashed password; we never see or store passwords.
- A database trigger (`handle_new_user`) creates a `profiles` row with `role = 'organizer'`. The role is never taken from what the user submits.
- **Logging in** sets a secure session cookie. `src/proxy.ts` refreshes it on each request.
- **Protected pages** call `requireUser()` or `requireAdmin()` from `lib/auth.ts` on the server. `requireAdmin()` reads the role from the database every time.
- **Email links** (confirm account, reset password) land on `/auth/confirm`, which exchanges the token for a session.

## 5. How the payment workflow works

The short version is below. [PAYMENT_INTEGRATION.md](PAYMENT_INTEGRATION.md) has the long version.

1. The contributor fills in checkout (`components/checkout/checkout-flow.tsx`).
2. The browser POSTs to `/api/checkout`. The server validates everything again.
3. `lib/payments/service.ts → startCheckout` asks the database (`start_contribution`) to create a **pending** contribution and transaction. An idempotency key makes retries safe.
4. The provider is asked to collect the money. The demo provider "sends" a signed webhook, which goes through the same verification path a real webhook would.
5. `record_payment_result` in the database moves the payment to successful or failed **exactly once**. Only successful payments count in totals.
6. The browser is sent to `/payment/success`, `/failed` or `/pending`, based on what the **database** says.

## 6. Branding and languages

- To rename the product or change its colours, edit `src/config/brand.ts`. The colours become CSS variables in `app/layout.tsx`, and Tailwind classes like `bg-primary` and `text-muted` use them.
- Languages: `profiles.preferred_language` already stores `en`, `rw` or `fr`. To add Kinyarwanda later, move UI strings into per-language dictionary files and pick one based on that preference. Next.js documents this in `node_modules/next/dist/docs/app/guides/internationalization.md`.

## 7. A note on Next.js 16

This project uses Next.js 16, which differs from many tutorials:

- `middleware.ts` is now **`proxy.ts`**.
- `params` and `searchParams` are **Promises**, so you have to `await` them.
- `cacheComponents` (the new caching model) is **switched off** on purpose. Almost every page depends on the signed-in user or on live payment data, so "render fresh on every request" is simpler and safer for now.
- The official docs ship inside the project, in `node_modules/next/dist/docs/`.

## 8. Everyday tasks

| I want to… | Do this |
| --- | --- |
| Change the database | Add a new file in `supabase/migrations/` (never edit old ones), then run `supabase db push` and `npx supabase gen types typescript --project-id <id> > src/types/database.ts` |
| Add a page | Create `src/app/<route>/page.tsx`. Use `requireUser()` if it's private |
| Add a form | Write a zod schema in `lib/validations`, a server action that calls `safeParse`, and a client component that calls the action |
| Add a payment provider | See PAYMENT_INTEGRATION.md, section 5 |
| Run checks before pushing | `npm run check` |
