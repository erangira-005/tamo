# Architecture decisions

Short records of the important choices: what was decided, and why.

### 1. Next.js + Supabase, rebuilt on a new branch
The first prototype was plain HTML on GitHub Pages. GitHub Pages can't run server code, and server code is required for payments: secrets, webhooks and server-side verification. Next.js gives pages and server logic in one TypeScript project. Supabase gives Postgres, Auth and Storage without running our own servers. The old site stays in git history on `main`.

### 2. The database enforces the rules, not just the app
Ownership, visibility, admin roles and the immutability of financial records are enforced with Row Level Security, column grants and triggers in Postgres. The Next.js code checks too, but only for good error messages. A bug in a page can't leak another organizer's data or alter a payment. The rules are tested against a real Postgres (`tests/db`).

### 3. Contributors never touch tables directly
Anonymous visitors have **no** table permissions. They use a few `SECURITY DEFINER` functions (`get_public_campaign`, `get_receipt`…), and those return only safe fields, with privacy settings already applied. Supabase's linter flags these functions as "callable by anon". That's intended, and each one carries its own checks.

### 4. A server secret instead of the service-role key
Payment state changes go through `start_contribution` and `record_payment_result`. They only work when called with `PAYMENTS_SERVER_SECRET`, which exists only in server environment variables; the database stores only its SHA-256 hash. So the app doesn't need Supabase's all-powerful service-role key at all, and a browser can never fake a payment result.

### 5. Money is an integer
Amounts are `BIGINT` in the smallest currency unit (RWF has none, so francs). There are no floats anywhere money is calculated. Every row carries a `currency`, ready for more currencies later.

### 6. Totals are calculated, never stored
"Raised" is always `SUM(amount) WHERE status = 'successful'`, either in the database functions or in the `campaign_progress` view. There is no counter column that could drift out of sync, and pending or failed payments can never inflate a total.

### 7. Payment providers behind one interface
`lib/payments/types.ts` defines `PaymentProvider`. The demo provider and the future MTN, Airtel and card adapters all implement it, so the checkout, pages and database don't change when a real provider is added.

### 8. Tamo never holds money
The design assumes a licensed provider collects payments and settles them directly to organizers. `settlement_profiles` stores only a provider-issued reference, never PINs, card numbers or pooled balances.

### 9. Demo data is clearly separated
Seeded campaigns, contributions and transactions are flagged `is_demo = true`. They show "Demo" badges in the UI, and the admin dashboard reports real and demo volume separately.

### 10. Simple over clever
There's no state-management library, no ORM, and Next's `cacheComponents` is off. Forms use plain React state plus zod. This keeps the code readable for a growing developer, and the remaining bottlenecks are documented in the README.
