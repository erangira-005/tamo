# Database

PostgreSQL on Supabase. The schema lives in `supabase/migrations/` and is applied in filename order:

| File | What it does |
| --- | --- |
| `…0001_remove_legacy_schema.sql` | Drops the first prototype's `lists`/`gifts` tables |
| `…0002_core_schema.sql` | Tables, constraints, indexes |
| `…0003_security_and_triggers.sql` | Guard triggers, Row Level Security, progress views |
| `…0004_public_and_payment_functions.sql` | Functions the app calls (`supabase.rpc`) |
| `…0005_storage_and_setup.sql` | Image bucket and the server-secret helper |

## Relationships

```
auth.users 1─1 profiles 1─* campaigns 1─* campaign_items
                   │             │              │
                   │             └──1─* contributions *─0..1┘
                   │                        │
                   │                        1─1 transactions ──* payment_events (by reference)
                   ├─* notifications
                   └─* settlement_profiles
campaigns 1─* campaign_reports
audit_logs (append-only log of who did what)
```

## Tables

| Table | Purpose | Notes |
| --- | --- | --- |
| `profiles` | One row per account | Created by trigger on sign-up. `role` is `organizer` or `admin`. Users can only update name, phone, avatar, language and notification settings |
| `campaigns` | A campaign page | `campaign_type`: event / wishlist / personal_goal. `visibility`: public / unlisted / private. `status`: draft / active / paused / completed / archived / suspended. `is_demo` marks seeded data |
| `campaign_items` | Event budget categories **and** wishlist items | `item_type` must match the campaign type (enforced by trigger). `status = funded` is set only by the payment system |
| `contributions` | What someone gave | `status`: pending / successful / failed / refunded. Emails and phone numbers are never returned publicly |
| `transactions` | The payment attempt | `provider_reference` (e.g. `TM-1A2B…`) is unguessable and appears on receipts. `idempotency_key` is unique, which prevents double charges |
| `payment_events` | Every provider event processed | Unique `(provider_name, provider_event_id)`, so duplicate webhooks are ignored |
| `settlement_profiles` | Where an organizer will be paid | Stores only a provider-issued reference; verification is set by admins/providers |
| `notifications` | Dashboard notifications | Users can only mark their own as read |
| `campaign_reports` | Reports from visitors | Readable by admins only |
| `audit_logs` | Security and financial events | Append-only; readable by admins only |
| `private.server_config` | SHA-256 hash of the payment server secret | Not reachable through the API |

## Views

- `campaign_progress` and `campaign_item_progress` give totals per campaign or item, counting **successful** contributions only. They use `security_invoker`, so RLS applies: an organizer sees only their own.

## Functions the app calls

| Function | Who can call it | What it does |
| --- | --- | --- |
| `get_public_campaign(slug)` | anyone | Safe campaign data, items with progress, supporters (privacy applied). Returns nothing for drafts, private, archived or suspended campaigns (except to the owner) |
| `list_public_campaigns(type, search, limit)` | anyone | Explore page. Public and active/completed only |
| `get_receipt(reference)` | anyone with the reference | Returns data **only** for successful payments |
| `get_payment_status(reference)` | anyone with the reference | Status only, no personal data |
| `report_campaign(...)` | anyone | Creates a report |
| `start_contribution(secret, ...)` | our server only (secret) | Creates pending contribution + transaction; idempotent; validates amount, campaign state, deadline and wishlist remaining amount |
| `record_payment_result(secret, ...)` | our server only (secret) | Applies a verified provider result once; ignores duplicates; checks the amount; marks items funded; notifies the organizer |
| `admin_*` | admins only (checked inside) | Overview, suspend/reactivate, verification, report status |

## Security rules in plain words

1. Visitors who aren't logged in can't read any table directly.
2. Organizers can read and edit **only their own** campaigns and items, and read contributions to **their own** campaigns.
3. Nobody can create, edit or delete contributions or transactions through the API. Only the payment functions can.
4. Even the database owner can't change a confirmed payment's amount, or move it backwards (successful → failed). Records can't be deleted.
5. Nobody can change their own `role`. To make someone an admin, run this in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'person@example.com';
   ```
6. Organizers can't suspend, verify or mark their own campaigns as demo, and a suspended campaign can't be edited by its owner.
7. A campaign's link (slug) can't change after it's published, so links people already received keep working.
8. Image uploads can only go into the uploader's own folder (`campaign-images/<user-id>/…`). The bucket enforces a 5 MB limit and JPG/PNG/WebP only.

All of these are covered by tests in `tests/db/`.

## Regenerating TypeScript types

```bash
npx supabase gen types typescript --project-id gwfcwjafouetrxhazefj > src/types/database.ts
```
