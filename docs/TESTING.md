# Testing

## Automated tests

```bash
npm test          # unit + database tests, no internet or Supabase needed
npm run test:e2e  # browser tests, needs `npm run dev` running with Supabase configured
```

**Database tests** (`tests/db/`) run the real migrations inside PGlite, a full Postgres compiled to WebAssembly, with a small stand-in for Supabase's `auth` schema and roles. That means Row Level Security, triggers and payment functions are tested for real.

| Requirement | Where |
| --- | --- |
| Registration creates an organizer profile; no self-promotion to admin | `db/security.test.ts` → registration |
| Campaign creation, ownership, editing | `db/security.test.ts` → campaign ownership |
| Public / unlisted / private / draft visibility | `db/security.test.ts` → public visibility |
| Wishlist item creation and type rules | `db/security.test.ts` → item type rule; `unit/logic.test.ts` → campaign validation |
| Contribution creation, idempotency | `db/payments.test.ts` → starting a contribution |
| Payment success / failure / pending | `db/payments.test.ts`, `unit/payment-service.test.ts` |
| Duplicate webhook prevention | `db/payments.test.ts`, `unit/payment-service.test.ts` |
| Funding progress calculations | `unit/logic.test.ts` → funding progress |
| Anonymous contribution visibility | `db/payments.test.ts` → privacy settings |
| Unauthorized access (anon, other organizers, admin functions) | `db/security.test.ts` |
| Dashboard financial calculations | `unit/logic.test.ts`, `db/payments.test.ts` → progress view |
| Immutable financial records | `db/payments.test.ts` → immutable |

## Manual testing checklist

Do this on a phone (or a narrow browser window) and on a laptop.

**Public**
- [ ] Homepage loads, demo campaigns show "Demo", and the "How it works" link scrolls to the right section
- [ ] Explore: the type tabs and the search both filter
- [ ] Campaign page: progress, categories/items, supporters, and the anonymous names show as "Anonymous"
- [ ] WhatsApp share opens with the correct link; Copy link copies it; Share opens the phone's share sheet
- [ ] Every footer link opens a page (no dead links)

**Contributing (no account)**
- [ ] Checkout: suggested and custom amounts, choosing a category or item, and the validation messages
- [ ] "Gift the rest" on a wishlist item pre-fills the remaining amount
- [ ] Success: receipt shows "Demo receipt", the total goes up, the supporter appears
- [ ] Failure: failure page, total unchanged, "Try again" works
- [ ] Pending: the pending page turns into a success after about 20 seconds
- [ ] Double-tapping Pay creates only one contribution
- [ ] Opening `/payment/success?ref=<a failed reference>` does **not** show a receipt

**Organizer**
- [ ] Register → confirm email (if enabled) → dashboard
- [ ] Create an event with categories, a wishlist with an image, and a personal goal
- [ ] Save a draft, edit it, publish it (with confirmation)
- [ ] Unlisted campaigns don't appear on Explore; private ones can't receive contributions
- [ ] Pause → the checkout is blocked; resume; complete; archive
- [ ] The dashboard totals match the confirmed contributions only
- [ ] Contributions: search, filters, sorting, details, CSV export opens in Excel
- [ ] A notification appears after a successful contribution
- [ ] Settings: profile photo, name and password change
- [ ] Logged in as another user, `/dashboard/campaigns/<someone else's id>` shows "not found"

**Admin** (after setting your role in SQL)
- [ ] `/admin` opens; for non-admins it redirects
- [ ] Suspend a campaign → its public page returns 404, and the owner sees it as suspended and gets a notification
- [ ] Report a campaign from its page → it appears in Admin → Reports
