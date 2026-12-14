-- =====================================================================
-- 0003 — Helper functions, guard triggers, Row Level Security, views.
--
-- How access works (short version):
--   * anon (contributors) cannot read or write any table directly. They use
--     a few SECURITY DEFINER functions (0004) that return only safe fields.
--   * authenticated users (organizers) can read and manage their OWN rows,
--     enforced by the RLS policies below — not by the frontend.
--   * admins are profiles with role = 'admin'. Nobody can make themselves
--     admin through the API; it is set in the SQL editor (see DATABASE.md).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- True when running as a database owner role: the SQL editor, migrations,
-- or inside a SECURITY DEFINER function. False for API callers (anon /
-- authenticated), whose writes must obey the guard triggers.
create or replace function private.is_privileged()
returns boolean language sql stable set search_path = '' as $$
  select current_user not in ('anon', 'authenticated');
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function private.write_audit(
  p_action text, p_entity_type text, p_entity_id uuid, p_metadata jsonb default '{}'::jsonb
) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------
-- New user -> profile
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), 120)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Backfill profiles for accounts created before this migration.
insert into public.profiles (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Guard: profiles.role can never be changed through the API
-- ---------------------------------------------------------------------
create or replace function private.guard_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  if private.is_privileged() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.role := 'organizer';
  elsif new.role is distinct from old.role or new.id is distinct from old.id then
    raise exception 'You cannot change this field' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_guard before insert or update on public.profiles
  for each row execute function private.guard_profile();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Guard: what organizers may change on their campaigns
-- ---------------------------------------------------------------------
create or replace function private.guard_campaign()
returns trigger language plpgsql set search_path = '' as $$
begin
  if private.is_privileged() then
    if tg_op = 'UPDATE' and new.status = 'active' and old.published_at is null then
      new.published_at := now();
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.owner_id is distinct from auth.uid() then
      raise exception 'Campaigns must be owned by the signed-in user' using errcode = '42501';
    end if;
    if new.status not in ('draft', 'active') then
      raise exception 'New campaigns must be drafts or active' using errcode = '22023';
    end if;
    new.is_demo := false;
    new.verification_status := 'unverified';
    new.published_at := case when new.status = 'active' then now() end;
    return new;
  end if;

  -- UPDATE by the owner
  if old.status = 'suspended' then
    raise exception 'This campaign is suspended. Contact support.' using errcode = '42501';
  end if;
  if new.status = 'suspended' then
    raise exception 'Only administrators can suspend campaigns' using errcode = '42501';
  end if;
  if new.owner_id is distinct from old.owner_id
     or new.is_demo is distinct from old.is_demo
     or new.verification_status is distinct from old.verification_status
     or new.currency is distinct from old.currency
     or new.created_at is distinct from old.created_at then
    raise exception 'You cannot change this field' using errcode = '42501';
  end if;
  -- The link people already received must keep working once published.
  if old.published_at is not null and new.slug is distinct from old.slug then
    raise exception 'The campaign link cannot change after publishing' using errcode = '42501';
  end if;
  if new.status = 'active' and old.published_at is null then
    new.published_at := now();
  else
    new.published_at := old.published_at;
  end if;
  return new;
end;
$$;

create trigger campaigns_guard before insert or update on public.campaigns
  for each row execute function private.guard_campaign();
create trigger campaigns_updated_at before update on public.campaigns
  for each row execute function private.set_updated_at();

create or replace function private.audit_campaign()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit('campaign.created', 'campaign', new.id,
      jsonb_build_object('status', new.status, 'type', new.campaign_type));
  elsif new.status is distinct from old.status then
    perform private.write_audit('campaign.status_changed', 'campaign', new.id,
      jsonb_build_object('from', old.status, 'to', new.status));
  elsif new.target_amount is distinct from old.target_amount then
    perform private.write_audit('campaign.target_changed', 'campaign', new.id,
      jsonb_build_object('from', old.target_amount, 'to', new.target_amount));
  end if;
  return new;
end;
$$;

create trigger campaigns_audit after insert or update on public.campaigns
  for each row execute function private.audit_campaign();

-- ---------------------------------------------------------------------
-- Guard: campaign items must match the campaign type and be editable
-- ---------------------------------------------------------------------
create or replace function private.guard_campaign_item()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_campaign public.campaigns;
begin
  select * into v_campaign from public.campaigns
  where id = case when tg_op = 'DELETE' then old.campaign_id else new.campaign_id end;

  if private.is_privileged() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if v_campaign.status in ('archived', 'suspended', 'completed') then
    raise exception 'This campaign can no longer be edited' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if tg_op = 'UPDATE' and new.campaign_id is distinct from old.campaign_id then
    raise exception 'Items cannot move between campaigns' using errcode = '42501';
  end if;
  if (v_campaign.campaign_type = 'event' and new.item_type <> 'expense_category')
     or (v_campaign.campaign_type = 'wishlist' and new.item_type <> 'wishlist_item')
     or v_campaign.campaign_type = 'personal_goal' then
    raise exception 'This item type does not match the campaign type' using errcode = '22023';
  end if;
  -- "funded" is set by the payment system, not by hand.
  if (tg_op = 'INSERT' and new.status = 'funded')
     or (tg_op = 'UPDATE' and new.status = 'funded' and old.status <> 'funded') then
    raise exception 'Items are marked funded automatically' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger campaign_items_guard before insert or update or delete on public.campaign_items
  for each row execute function private.guard_campaign_item();
create trigger campaign_items_updated_at before update on public.campaign_items
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Guard: financial records are immutable
--   * Nobody may delete contributions or transactions.
--   * Amount, currency, campaign, item and references never change.
--   * Status only moves forward: pending -> successful | failed,
--     successful -> refunded. A confirmed record is never silently altered.
-- ---------------------------------------------------------------------
create or replace function private.guard_financial_record()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Financial records cannot be deleted' using errcode = '42501';
  end if;

  if not private.is_privileged() then
    raise exception 'Financial records can only be changed by the payment system' using errcode = '42501';
  end if;

  if new.amount is distinct from old.amount
     or new.currency is distinct from old.currency
     or new.is_demo is distinct from old.is_demo
     or new.created_at is distinct from old.created_at then
    raise exception 'Financial record core fields are immutable' using errcode = '42501';
  end if;

  if new.status is distinct from old.status
     and not (old.status = 'pending' and new.status in ('successful', 'failed'))
     and not (old.status = 'successful' and new.status = 'refunded') then
    raise exception 'Invalid payment status change: % -> %', old.status, new.status using errcode = '22023';
  end if;
  if old.status <> 'pending' and new.confirmed_at is distinct from old.confirmed_at then
    raise exception 'Confirmation time cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function private.guard_contribution_links()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.campaign_id is distinct from old.campaign_id
     or new.campaign_item_id is distinct from old.campaign_item_id
     or new.contributor_name is distinct from old.contributor_name then
    raise exception 'Contribution core fields are immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function private.guard_transaction_links()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.contribution_id is distinct from old.contribution_id
     or new.provider_reference is distinct from old.provider_reference
     or new.idempotency_key is distinct from old.idempotency_key
     or new.provider_name is distinct from old.provider_name then
    raise exception 'Transaction core fields are immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger contributions_guard before update or delete on public.contributions
  for each row execute function private.guard_financial_record();
create trigger contributions_guard_links before update on public.contributions
  for each row execute function private.guard_contribution_links();
create trigger transactions_guard before update or delete on public.transactions
  for each row execute function private.guard_financial_record();
create trigger transactions_guard_links before update on public.transactions
  for each row execute function private.guard_transaction_links();
create trigger transactions_updated_at before update on public.transactions
  for each row execute function private.set_updated_at();

create or replace function private.block_changes()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'This table is append-only' using errcode = '42501';
end;
$$;

create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function private.block_changes();
create trigger payment_events_append_only before update or delete on public.payment_events
  for each row execute function private.block_changes();

-- Settlement verification is set by admins/providers, not by the organizer.
create or replace function private.guard_settlement_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  if private.is_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    new.verification_status := 'unverified';
  elsif new.verification_status is distinct from old.verification_status
        or new.owner_id is distinct from old.owner_id then
    raise exception 'You cannot change this field' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger settlement_profiles_guard before insert or update on public.settlement_profiles
  for each row execute function private.guard_settlement_profile();
create trigger settlement_profiles_updated_at before update on public.settlement_profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_items enable row level security;
alter table public.contributions enable row level security;
alter table public.transactions enable row level security;
alter table public.payment_events enable row level security;
alter table public.settlement_profiles enable row level security;
alter table public.notifications enable row level security;
alter table public.campaign_reports enable row level security;
alter table public.audit_logs enable row level security;

-- Contributors (anon) never touch tables directly.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema private from anon, authenticated;
revoke all on schema private from anon, authenticated;

-- profiles: read your own row; admins read all. Only safe columns are updatable.
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, phone, avatar_url, preferred_language, notify_on_contribution, notify_by_email)
  on public.profiles to authenticated;

-- campaigns: owners manage their own; admins can read all.
-- Public pages read through get_public_campaign() instead of this table.
create policy "campaigns: owner or admin reads" on public.campaigns
  for select to authenticated using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "campaigns: owner creates" on public.campaigns
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "campaigns: owner updates" on public.campaigns
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "campaigns: owner deletes drafts" on public.campaigns
  for delete to authenticated using (owner_id = (select auth.uid()) and status = 'draft');

-- campaign_items: same ownership, via the parent campaign.
create policy "items: owner or admin reads" on public.campaign_items
  for select to authenticated using (
    exists (select 1 from public.campaigns c where c.id = campaign_id
            and (c.owner_id = (select auth.uid()) or (select public.is_admin()))));
create policy "items: owner inserts" on public.campaign_items
  for insert to authenticated with check (
    exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner_id = (select auth.uid())));
create policy "items: owner updates" on public.campaign_items
  for update to authenticated using (
    exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner_id = (select auth.uid())));
create policy "items: owner deletes" on public.campaign_items
  for delete to authenticated using (
    exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner_id = (select auth.uid())));

-- contributions / transactions: read-only for the campaign owner and admins.
-- There are deliberately NO insert/update/delete policies: only the payment
-- functions in 0004 (SECURITY DEFINER) write these tables.
create policy "contributions: campaign owner or admin reads" on public.contributions
  for select to authenticated using (
    exists (select 1 from public.campaigns c where c.id = campaign_id
            and (c.owner_id = (select auth.uid()) or (select public.is_admin()))));
create policy "transactions: campaign owner or admin reads" on public.transactions
  for select to authenticated using (
    exists (select 1 from public.contributions k join public.campaigns c on c.id = k.campaign_id
            where k.id = contribution_id and (c.owner_id = (select auth.uid()) or (select public.is_admin()))));
revoke insert, update, delete on public.contributions, public.transactions, public.payment_events,
  public.audit_logs, public.campaign_reports, public.notifications from authenticated;

create policy "payment_events: admin reads" on public.payment_events
  for select to authenticated using ((select public.is_admin()));

-- settlement_profiles: private to the owner (admins can review).
create policy "settlement: owner or admin reads" on public.settlement_profiles
  for select to authenticated using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "settlement: owner creates" on public.settlement_profiles
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "settlement: owner updates" on public.settlement_profiles
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- notifications: your own only; you may only flip is_read.
create policy "notifications: read own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark own read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (is_read) on public.notifications to authenticated;

-- reports and audit logs: admins read; writes happen through functions.
create policy "reports: admin reads" on public.campaign_reports
  for select to authenticated using ((select public.is_admin()));
create policy "audit: admin reads" on public.audit_logs
  for select to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- Progress views. security_invoker = true means RLS of the CALLER applies,
-- so an organizer only ever sees totals for their own campaigns.
-- Only SUCCESSFUL contributions count as money raised.
-- ---------------------------------------------------------------------
create view public.campaign_progress with (security_invoker = true) as
select
  c.id as campaign_id,
  coalesce(sum(k.amount) filter (where k.status = 'successful'), 0)::bigint as raised_amount,
  count(k.id) filter (where k.status = 'successful')::integer as successful_count,
  count(k.id) filter (where k.status = 'pending')::integer as pending_count,
  count(k.id) filter (where k.status = 'failed')::integer as failed_count
from public.campaigns c
left join public.contributions k on k.campaign_id = c.id
group by c.id;

create view public.campaign_item_progress with (security_invoker = true) as
select
  i.id as campaign_item_id,
  i.campaign_id,
  coalesce(sum(k.amount) filter (where k.status = 'successful'), 0)::bigint as raised_amount,
  count(k.id) filter (where k.status = 'successful')::integer as successful_count
from public.campaign_items i
left join public.contributions k on k.campaign_item_id = i.id
group by i.id, i.campaign_id;

revoke all on public.campaign_progress, public.campaign_item_progress from anon;
grant select on public.campaign_progress, public.campaign_item_progress to authenticated;
