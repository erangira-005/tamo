-- =====================================================================
-- 0006 — Explicit table privileges for signed-in users.
--
-- Newer Supabase projects do NOT automatically grant the `authenticated`
-- role access to new tables. Without these grants every logged-in page
-- failed with "permission denied for table profiles".
--
-- Privileges decide WHICH operations a role may attempt; Row Level
-- Security (0003) still decides WHICH ROWS. Both are needed.
-- =====================================================================

-- Nobody using the API needs these.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

grant select on public.profiles to authenticated;
-- (column-level UPDATE on profiles was granted in 0003)

grant select, insert, update, delete on public.campaigns to authenticated;
grant select, insert, update, delete on public.campaign_items to authenticated;

-- Financial tables: read-only. Writes happen only in payment functions.
grant select on public.contributions to authenticated;
grant select on public.transactions to authenticated;
grant select on public.payment_events to authenticated;

grant select, insert, update on public.settlement_profiles to authenticated;
grant select on public.notifications to authenticated;
-- (column-level UPDATE (is_read) on notifications was granted in 0003)
grant select on public.campaign_reports to authenticated;
grant select on public.audit_logs to authenticated;

grant select on public.campaign_progress, public.campaign_item_progress to authenticated;
