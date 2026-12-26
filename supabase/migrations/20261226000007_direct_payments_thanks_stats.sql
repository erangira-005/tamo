-- =====================================================================
-- 0007 — Beta launch features
--
-- 1. DIRECT PAYMENTS (beta mode). Guests send mobile money straight to
--    the organizer's own number and then tell us they did. The
--    contribution stays PENDING until the organizer confirms they
--    received it. Impano never holds or moves the money.
-- 2. THANK-YOUS: organizers can mark who they have thanked.
-- 3. VISITS & SHARES: daily counters per campaign.
-- 4. Demo campaigns can be left out of public listings.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Where guests send money (shown to people who open the campaign)
-- ---------------------------------------------------------------------
alter table public.campaigns
  add column payout_method text check (payout_method in ('mtn_momo', 'airtel_money')),
  add column payout_number text check (payout_number ~ '^\+2507[2389][0-9]{7}$'),
  add column payout_name text check (char_length(payout_name) between 2 and 80);

-- Confirm or reject a direct payment. Only the campaign owner can, and
-- only for direct payments that are still pending.
create or replace function public.confirm_direct_contribution(p_contribution_id uuid, p_received boolean)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_contribution public.contributions;
  v_tx public.transactions;
  v_owner uuid;
  v_status text := case when p_received then 'successful' else 'failed' end;
  v_item_target bigint;
  v_item_raised bigint;
begin
  select * into v_contribution from public.contributions where id = p_contribution_id for update;
  if not found then
    raise exception 'Contribution not found' using errcode = 'P0002';
  end if;
  select owner_id into v_owner from public.campaigns where id = v_contribution.campaign_id;
  if v_owner is distinct from auth.uid() then
    raise exception 'Only the organizer can confirm this payment' using errcode = '42501';
  end if;
  select * into v_tx from public.transactions where contribution_id = p_contribution_id for update;
  if v_tx.provider_name <> 'direct' then
    raise exception 'Only direct payments are confirmed by the organizer' using errcode = '22023';
  end if;
  if v_tx.status <> 'pending' then
    return jsonb_build_object('outcome', 'unchanged', 'status', v_tx.status);
  end if;

  update public.transactions set
    status = v_status,
    confirmed_at = case when p_received then now() end,
    failure_reason = case when p_received then null else 'The organizer did not receive this payment' end
  where id = v_tx.id;
  update public.contributions set
    status = v_status,
    confirmed_at = case when p_received then now() end
  where id = p_contribution_id;

  if p_received and v_contribution.campaign_item_id is not null then
    select i.target_amount, coalesce(sum(k.amount), 0) into v_item_target, v_item_raised
    from public.campaign_items i
    left join public.contributions k on k.campaign_item_id = i.id and k.status = 'successful'
    where i.id = v_contribution.campaign_item_id and i.item_type = 'wishlist_item'
    group by i.target_amount;
    if v_item_target is not null and v_item_raised >= v_item_target then
      update public.campaign_items set status = 'funded' where id = v_contribution.campaign_item_id and status = 'active';
    end if;
  end if;

  perform private.write_audit('payment.direct_' || v_status, 'transaction', v_tx.id,
    jsonb_build_object('amount', v_tx.amount, 'confirmed_by', auth.uid()));
  return jsonb_build_object('outcome', 'updated', 'status', v_status);
end;
$$;

-- Tell the organizer when someone says they've sent money directly.
create or replace function private.notify_direct_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_contribution public.contributions;
  v_campaign public.campaigns;
begin
  if new.provider_name <> 'direct' then
    return new;
  end if;
  select * into v_contribution from public.contributions where id = new.contribution_id;
  select * into v_campaign from public.campaigns where id = v_contribution.campaign_id;
  insert into public.notifications (user_id, title, message, notification_type, link)
  values (v_campaign.owner_id, 'Payment to confirm',
          v_contribution.contributor_name || ' says they sent ' || new.currency || ' '
            || to_char(new.amount, 'FM999,999,999,999') || ' for ' || v_campaign.title
            || '. Check your mobile money and confirm it.',
          'confirm_payment', '/dashboard/contributions?status=pending');
  return new;
end;
$$;

create trigger transactions_notify_direct after insert on public.transactions
  for each row execute function private.notify_direct_payment();

-- ---------------------------------------------------------------------
-- 2. Thank-yous
-- ---------------------------------------------------------------------
create table public.contribution_thanks (
  contribution_id uuid primary key references public.contributions (id) on delete cascade,
  thanked_at timestamptz not null default now()
);
alter table public.contribution_thanks enable row level security;

create policy "thanks: campaign owner reads" on public.contribution_thanks
  for select to authenticated using (exists (
    select 1 from public.contributions k join public.campaigns c on c.id = k.campaign_id
    where k.id = contribution_id and c.owner_id = (select auth.uid())));
create policy "thanks: campaign owner marks" on public.contribution_thanks
  for insert to authenticated with check (exists (
    select 1 from public.contributions k join public.campaigns c on c.id = k.campaign_id
    where k.id = contribution_id and c.owner_id = (select auth.uid()) and k.status = 'successful'));
create policy "thanks: campaign owner unmarks" on public.contribution_thanks
  for delete to authenticated using (exists (
    select 1 from public.contributions k join public.campaigns c on c.id = k.campaign_id
    where k.id = contribution_id and c.owner_id = (select auth.uid())));
grant select, insert, delete on public.contribution_thanks to authenticated;

-- ---------------------------------------------------------------------
-- 3. Visits & shares
-- ---------------------------------------------------------------------
create table public.campaign_daily_stats (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  day date not null default (now() at time zone 'Africa/Kigali')::date,
  views integer not null default 0 check (views >= 0),
  shares integer not null default 0 check (shares >= 0),
  primary key (campaign_id, day)
);
alter table public.campaign_daily_stats enable row level security;
create policy "stats: owner or admin reads" on public.campaign_daily_stats
  for select to authenticated using (exists (
    select 1 from public.campaigns c where c.id = campaign_id
    and (c.owner_id = (select auth.uid()) or (select public.is_admin()))));
grant select on public.campaign_daily_stats to authenticated;

-- Count a page view or a share. Visits by the organizer themselves are not counted.
create or replace function public.track_campaign_event(p_slug text, p_kind text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.campaigns;
  v_day date := (now() at time zone 'Africa/Kigali')::date;
begin
  if p_kind not in ('view', 'share') then
    return;
  end if;
  select * into c from public.campaigns where slug = lower(p_slug);
  if not found or not private.can_view_campaign(c) or c.owner_id = auth.uid() then
    return;
  end if;
  insert into public.campaign_daily_stats (campaign_id, day, views, shares)
  values (c.id, v_day, case when p_kind = 'view' then 1 else 0 end, case when p_kind = 'share' then 1 else 0 end)
  on conflict (campaign_id, day) do update set
    views = public.campaign_daily_stats.views + excluded.views,
    shares = public.campaign_daily_stats.shares + excluded.shares;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Public data: payout details + optional hiding of demo campaigns
-- ---------------------------------------------------------------------
drop function if exists public.list_public_campaigns(text, text, integer);
create or replace function public.list_public_campaigns(
  p_type text default null, p_search text default null, p_limit integer default 24, p_include_demo boolean default true
) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb) from (
    select c.slug, c.title, c.campaign_type, c.event_category, c.cover_image_url,
      c.target_amount, c.currency, c.status, c.is_demo, c.event_date,
      (select coalesce(sum(amount), 0) from public.contributions where campaign_id = c.id and status = 'successful') as raised_amount,
      (select count(*) from public.contributions where campaign_id = c.id and status = 'successful') as contributor_count
    from public.campaigns c
    where c.visibility = 'public' and c.status in ('active', 'completed')
      and (p_include_demo or not c.is_demo)
      and (p_type is null or c.campaign_type = p_type)
      and (p_search is null or p_search = '' or c.title ilike '%' || replace(replace(p_search, '%', ''), '_', '') || '%')
    order by c.published_at desc nulls last
    limit least(greatest(coalesce(p_limit, 24), 1), 60)
  ) t;
$$;

-- Payout details for the checkout, only while the campaign accepts contributions.
create or replace function public.get_campaign_payout(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('method', c.payout_method, 'number', c.payout_number, 'name', c.payout_name)
  from public.campaigns c
  where c.slug = lower(p_slug)
    and c.status = 'active' and c.visibility <> 'private'
    and (c.deadline is null or c.deadline > now())
    and c.payout_number is not null;
$$;

-- Admin overview gains "needs attention" numbers.
create or replace function public.admin_attention()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_admin();
  return jsonb_build_object(
    'open_reports', (select count(*) from public.campaign_reports where status = 'open'),
    'direct_unconfirmed_3d', (select count(*) from public.transactions
                              where provider_name = 'direct' and status = 'pending' and created_at < now() - interval '3 days'),
    'live_campaigns_without_payout', (select count(*) from public.campaigns
                                      where status = 'active' and not is_demo and payout_number is null),
    'pending_over_1h', (select count(*) from public.transactions
                        where provider_name <> 'direct' and status = 'pending' and created_at < now() - interval '1 hour'),
    'new_campaigns_7d', (select count(*) from public.campaigns where created_at > now() - interval '7 days' and not is_demo)
  );
end;
$$;

revoke execute on function public.confirm_direct_contribution(uuid, boolean) from public, anon;
revoke execute on function public.track_campaign_event(text, text) from public;
revoke execute on function public.list_public_campaigns(text, text, integer, boolean) from public;
revoke execute on function public.get_campaign_payout(text) from public;
revoke execute on function public.admin_attention() from public, anon;
revoke execute on function private.notify_direct_payment() from public, anon, authenticated;
grant execute on function public.confirm_direct_contribution(uuid, boolean) to authenticated;
grant execute on function public.track_campaign_event(text, text) to anon, authenticated;
grant execute on function public.list_public_campaigns(text, text, integer, boolean) to anon, authenticated;
grant execute on function public.get_campaign_payout(text) to anon, authenticated;
grant execute on function public.admin_attention() to authenticated;
