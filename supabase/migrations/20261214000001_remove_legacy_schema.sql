-- =====================================================================
-- 0001 — Remove the first prototype's tables (lists / gifts).
--
-- The first version of Tamo (plain HTML on GitHub Pages) used the tables
-- below. The Next.js rebuild replaces them with campaigns, campaign_items,
-- contributions and transactions. Only test data lived in these tables.
-- `if exists` makes this safe to run on a fresh database too.
-- =====================================================================

drop function if exists public.thank_contribution(bigint);
drop function if exists public.my_dashboard();
drop function if exists public.create_list(jsonb);
drop function if exists public.offer_wish(text, bigint, text, text);
drop function if exists public.give_gift(text, bigint, integer, text, text, boolean, text, text);
drop function if exists public.get_list(text);
drop function if exists public.tamo_gifts(bigint);
drop function if exists public.tamo_make_slug(text);
drop function if exists public.tamo_reference();
drop function if exists public.tamo_text(text, text, integer, boolean);

drop table if exists public.contributions cascade;
drop table if exists public.gifts cascade;
drop table if exists public.list_private cascade;
drop table if exists public.lists cascade;
