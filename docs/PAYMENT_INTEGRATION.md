# Payment integration

## 0. Beta: DIRECT mode (`NEXT_PUBLIC_PAYMENTS_MODE=direct`)

For the beta launch, Impano does not collect money at all:

1. The organizer adds the mobile money number guests should send to (campaign **Settings** step: service, number, registered name). A list can't be published without it.
2. At checkout the guest picks what to give, then sees "Send RWF X with MTN MoMo to 078… (Name)". They send it from their own phone, tick "I've sent it", and submit.
3. That creates a **pending** contribution (provider `direct`, `is_demo = false`) and notifies the organizer.
4. The organizer checks their mobile money messages and taps **Received** or **Not received** (dashboard and Contributions page). The database function `confirm_direct_contribution` only lets the list's owner do this, only once, and only for direct payments.
5. Only confirmed payments count, appear on the list, and get a receipt.

Things to know:
- **Trust:** a guest's tick proves nothing; the organizer's confirmation does. An organizer could wrongly confirm or reject: that only affects their own list's totals, and is audit-logged.
- **Privacy:** the guest is told the organizer will see the number they sent from, so it can be matched.
- **Example lists** (seed data) can't receive money in this mode: the checkout page and the API both refuse.
- **No licence needed for Impano** to run this, because Impano never holds or moves funds, but confirm this with your lawyer.

## 1. DEMO MODE (`NEXT_PUBLIC_PAYMENTS_MODE=demo`)

`NEXT_PUBLIC_PAYMENTS_MODE=demo`. The only active provider is the **mock provider** (`src/lib/payments/providers/mock.ts`):

- It never contacts MTN, Airtel, a card network or any other payment system, and it never moves money.
- Every transaction it creates has `provider_name = 'mock'` and `is_demo = true`.
- A "DEMO MODE" banner shows on every page, and receipts say "Demo receipt".
- On the checkout review step, the contributor picks the simulated result:
  - **Success:** the provider immediately "sends" a signed success webhook.
  - **Failure:** it sends a signed failure webhook.
  - **Pending:** it sends nothing. The pending page polls, and the payment is confirmed about 20 seconds after it started, like someone approving the MoMo prompt late.

## 2. The workflow (the same for demo and real providers)

```
Browser                Next.js server                       Database                 Provider
  │ POST /api/checkout   │                                     │                         │
  │─────────────────────>│ validate (zod)                      │                         │
  │                      │ start_contribution(secret, …) ─────>│ pending contribution    │
  │                      │                                     │ + pending transaction   │
  │                      │<──── reference TM-…, is_new ────────│ (idempotent)            │
  │                      │ provider.initiatePayment ──────────────────────────────────────>│
  │                      │                                     │                         │ customer approves
  │                      │<──────────── POST /api/payments/webhook/<provider> ───────────│
  │                      │ provider.verifyWebhook (signature!) │                         │
  │                      │ record_payment_result(secret, …) ──>│ pending → successful    │
  │                      │                                     │   (once; duplicates     │
  │                      │                                     │    ignored)             │
  │<── status from DB ───│                                     │                         │
  │ → /payment/success?ref=TM-…   (receipt shown only if the DB says successful)         │
```

The rules this workflow enforces:

- **The browser never decides the outcome.** It only shows what the database says.
- **Pending and failed payments never count** towards any total.
- **Idempotency:** the checkout sends a key that's unique to the payment. Retrying with the same key returns the same transaction and never starts a second charge.
- **Duplicate webhooks** are recorded once in `payment_events`; repeats are ignored.
- **Final states are final.** A late "failed" event can't undo a success. Corrections happen through a refund (`successful → refunded`), never by editing.
- **Amount check:** if a provider reports success for a different amount or currency, the payment is marked failed.

## 3. Files

| File | Role |
| --- | --- |
| `src/lib/payments/types.ts` | The `PaymentProvider` interface every adapter implements |
| `src/lib/payments/service.ts` | `startCheckout`, `handleWebhook`, `refreshPaymentStatus` |
| `src/lib/payments/supabase-store.ts` | Calls the database payment functions with the server secret |
| `src/lib/payments/registry.ts` | Picks the provider for a payment method (demo → mock) |
| `src/lib/payments/signature.ts` | HMAC signing and verification helpers |
| `src/lib/payments/providers/mock.ts` | The demo provider |
| `src/lib/payments/providers/unconfigured.ts` | MTN, Airtel and card placeholders: they do nothing and reject every webhook |
| `src/app/api/checkout/route.ts` | Starts a payment |
| `src/app/api/payments/webhook/[provider]/route.ts` | Receives provider webhooks |
| `src/app/api/payments/status/route.ts` | Used by the pending page |

## 4. Before enabling real payments

**None of these are done yet.**

1. **Choose a licensed provider or aggregator.** MTN MoMo and Airtel Money have their own merchant APIs. Aggregators can cover mobile money and cards through one integration. Confirm the provider is licensed by the **National Bank of Rwanda (BNR)**.
2. **Settlement model.** The architecture assumes the provider settles **directly to each organizer**, with Tamo never holding funds. Confirm the provider supports this (often called split payments, sub-merchants or marketplace payouts) and what organizer onboarding/KYC it requires.
3. **Regulatory review.** Using a licensed provider doesn't automatically make the platform compliant. Get legal advice on BNR payment-service regulations and on whether Tamo's role needs its own licence or registration.
4. **Data protection.** Rwanda's Law No. 058/2021 on the protection of personal data and privacy covers registration with the data protection authority (NCSA), privacy notices, and cross-border data transfer (Supabase region).
5. **Terms, fees, refunds and disputes.** Publish them, and add a refund flow (`refunded` status exists, but there's no UI yet).
6. **Sandbox testing** with the provider's official test environment.

## 5. Adding a real provider (when the above is ready)

1. Create `src/lib/payments/providers/<name>.ts` implementing `PaymentProvider`:
   - `initiatePayment`: call the provider's documented API with our `reference` as the external ID. Return `approve_on_phone` (mobile money) or `redirect` (hosted card page). **Never** treat the API's "accepted" response as success.
   - `verifyWebhook`: authenticate exactly as the provider documents (signature header, shared secret, IP allow-list, timestamp). Return `null` if anything doesn't verify. Map the provider's statuses to `successful | failed | pending`, and use the provider's unique event or transaction ID as `eventId`.
   - `queryPaymentStatus`: call the provider's status endpoint (server to server).
   - `isConfigured`: return true only when all its credentials are present.
2. Add its credentials to the server environment (never `NEXT_PUBLIC_`).
3. Register it in `registry.ts`.
4. Give the provider your webhook URL: `https://<your-domain>/api/payments/webhook/<name>`.
5. Write tests like `tests/unit/payment-service.test.ts` for its webhook verification.
6. Only then set `NEXT_PUBLIC_PAYMENTS_MODE=live`. Live mode disables the mock provider automatically.

Card data must only ever be entered on the provider's hosted page or SDK. Tamo must never receive or store card numbers or mobile money PINs.
