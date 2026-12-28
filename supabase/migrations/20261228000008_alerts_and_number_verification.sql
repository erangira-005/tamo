-- =====================================================================
-- 0008 · Organizer alerts, reminders, MoMo number verification,
--        and phone sign-in support
--
-- 1. ALERTS. When a guest says "I've sent it", the server looks up who to
--    tell (server_gift_alert) and sends an SMS or email. Once a day it
--    asks for organizers with gifts still unconfirmed after 24 hours
--    (server_pending_reminders). Every send is logged (private.alert_log)
--    so nobody is alerted twice for the same thing.
--
-- 2. VERIFICATION. Before publishing, an organizer proves the MoMo number
--    is theirs: the server asks for a one-time code (server_issue_payout_code)
--    and texts it; the organizer types it (verify_payout_code). Only a hash
--    of the code is stored. A number the organizer signed in with by SMS
--    counts as verified already.
--
-- 3. PHONE SIGN-IN. New accounts made with a phone number get their
--    number copied into their profile.
--
-- All server_* functions require the server secret (see 0004), so a
-- browser can never read organizers' contact details or mint codes.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profiles: copy the phone of accounts created by SMS sign-in
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, phone, full_name)
  values (
    new.id,
    new.email,
    case when new.phone is not null and new.phone <> '' then '+' || ltrim(new.phone, '+') end,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), '')), 120)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Alert log
-- ---------------------------------------------------------------------
create table private.alert_log (
  id bigserial primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  contribution_id uuid references public.contributions (id) on delete set null,
  kind text not null check (kind in ('new_gift', 'reminder', 'payout_code')),
  channel text not null check (channel in ('sms', 'email', 'none')),
  ok boolean not null,
  detail text check (char_length(detail) <= 300),
  created_at timestamptz not null default now()
);
create index alert_log_owner_kind_idx on private.alert_log (owner_id, kind, created_at desc);
create index alert_log_contribution_idx on private.alert_log (contribution_id);

-- Who to tell about a new direct gift, found by its payment reference.
-- Returns nothing if the gift is not a pending direct one, or if the
-- organizer was already alerted about it.
create or replace function public.server_gift_alert(p_server_secret text, p_reference text)
returns table (
  owner_id uuid, owner_name text, owner_email text, owner_phone text, payout_number text,
  wants_alerts boolean, wants_email boolean,
  campaign_title text, gift_title text, giver text, amount bigint, currency text, contribution_id uuid
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_server_secret(p_server_secret);
  return query
  select k.owner_id, p.full_name, coalesce(p.email, u.email), p.phone, k.payout_number,
         p.notify_on_contribution, p.notify_by_email,
         k.title, i.title,
         case when c.is_anonymous then 'Someone' else c.contributor_name end,
         c.amount, c.currency, c.id
  from public.transactions t
  join public.contributions c on c.id = t.contribution_id
  join public.campaigns k on k.id = c.campaign_id
  join public.profiles p on p.id = k.owner_id
  join auth.users u on u.id = k.owner_id
  left join public.campaign_items i on i.id = c.campaign_item_id
  where t.provider_reference = p_reference
    and t.provider_name = 'direct'
    and t.status = 'pending'
    and not exists (select 1 from private.alert_log a where a.contribution_id = c.id and a.kind = 'new_gift' and a.ok);
end;
$$;

-- Organizers with direct gifts unconfirmed for more than 24 hours (and
-- less than 14 days), who have not had a reminder in the last 20 hours.
create or replace function public.server_pending_reminders(p_server_secret text)
returns table (
  owner_id uuid, owner_name text, owner_email text, owner_phone text, payout_number text,
  wants_email boolean, pending_count integer
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_server_secret(p_server_secret);
  return query
  select k.owner_id, max(p.full_name), max(coalesce(p.email, u.email)), max(p.phone), max(k.payout_number),
         bool_or(p.notify_by_email), count(*)::integer
  from public.transactions t
  join public.contributions c on c.id = t.contribution_id
  join public.campaigns k on k.id = c.campaign_id
  join public.profiles p on p.id = k.owner_id
  join auth.users u on u.id = k.owner_id
  where t.provider_name = 'direct' and t.status = 'pending'
    and t.created_at < now() - interval '24 hours'
    and t.created_at > now() - interval '14 days'
    and p.notify_on_contribution
    and not exists (
      select 1 from private.alert_log a
      where a.owner_id = k.owner_id and a.kind = 'reminder' and a.ok and a.created_at > now() - interval '20 hours'
    )
  group by k.owner_id
  limit 500;
end;
$$;

create or replace function public.server_log_alert(
  p_server_secret text, p_owner uuid, p_contribution uuid, p_kind text, p_channel text, p_ok boolean, p_detail text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_server_secret(p_server_secret);
  insert into private.alert_log (owner_id, contribution_id, kind, channel, ok, detail)
  values (p_owner, p_contribution, p_kind, p_channel, p_ok, left(p_detail, 300));
end;
$$;

-- ---------------------------------------------------------------------
-- MoMo number verification
-- ---------------------------------------------------------------------
create table private.payout_codes (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  phone text not null,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index payout_codes_user_idx on private.payout_codes (user_id, phone, created_at desc);

create table public.verified_payout_numbers (
  user_id uuid not null references auth.users (id) on delete cascade,
  phone text not null check (phone ~ '^\+2507[2389][0-9]{7}$'),
  verified_at timestamptz not null default now(),
  primary key (user_id, phone)
);
alter table public.verified_payout_numbers enable row level security;
create policy "Owners see their verified numbers" on public.verified_payout_numbers
  for select to authenticated using (user_id = (select auth.uid()));
-- No insert/update/delete policies: rows are only added by verify_payout_code().
grant select on public.verified_payout_numbers to authenticated;

create or replace function private.code_hash(p_user uuid, p_phone text, p_code text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p_user::text || ':' || p_phone || ':' || p_code, 'sha256'), 'hex');
$$;

-- Is this number proven to belong to this user? (Verified by code, or the
-- number they signed in with by SMS.)
create or replace function private.payout_verified(p_user uuid, p_phone text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_phone is not null and (
    exists (select 1 from public.verified_payout_numbers v where v.user_id = p_user and v.phone = p_phone)
    or exists (select 1 from auth.users u where u.id = p_user and u.phone is not null and u.phone <> ''
               and '+' || ltrim(u.phone, '+') = p_phone and u.phone_confirmed_at is not null)
  );
$$;

-- Server only: make a 6-digit code for the signed-in user (the server
-- passes their id from the session) and return it so it can be texted.
create or replace function public.server_issue_payout_code(p_server_secret text, p_user uuid, p_phone text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_code text;
begin
  perform private.assert_server_secret(p_server_secret);
  if p_user is null or not exists (select 1 from auth.users where id = p_user) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_phone is null or p_phone !~ '^\+2507[2389][0-9]{7}$' then
    raise exception 'Enter an MTN or Airtel number like 078 123 4567.' using errcode = '22023';
  end if;
  if (select count(*) from private.payout_codes where user_id = p_user and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Too many codes sent. Please try again in an hour.' using errcode = 'P0001';
  end if;
  v_code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
  insert into private.payout_codes (user_id, phone, code_hash, expires_at)
  values (p_user, p_phone, private.code_hash(p_user, p_phone, v_code), now() + interval '10 minutes');
  return v_code;
end;
$$;

-- The organizer types the code they received.
create or replace function public.verify_payout_code(p_phone text, p_code text)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_row private.payout_codes%rowtype;
begin
  if v_uid is null then
    raise exception 'Please sign in first.' using errcode = '42501';
  end if;
  select * into v_row from private.payout_codes
  where user_id = v_uid and phone = p_phone and used_at is null
  order by created_at desc limit 1
  for update;
  if not found or v_row.expires_at < now() then
    raise exception 'That code has expired. Send a new one.' using errcode = 'P0001';
  end if;
  if v_row.attempts >= 5 then
    raise exception 'Too many wrong tries. Send a new code.' using errcode = 'P0001';
  end if;
  if v_row.code_hash <> private.code_hash(v_uid, p_phone, coalesce(trim(p_code), '')) then
    update private.payout_codes set attempts = attempts + 1 where id = v_row.id;
    return false;
  end if;
  update private.payout_codes set used_at = now() where id = v_row.id;
  insert into public.verified_payout_numbers (user_id, phone) values (v_uid, p_phone)
  on conflict do nothing;
  return true;
end;
$$;

-- For the signed-in organizer's own forms.
create or replace function public.payout_number_verified(p_phone text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and private.payout_verified((select auth.uid()), p_phone);
$$;

-- Guests see whether the number they are paying was verified.
create or replace function public.get_campaign_payout(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('method', c.payout_method, 'number', c.payout_number, 'name', c.payout_name,
                            'verified', private.payout_verified(c.owner_id, c.payout_number))
  from public.campaigns c
  where c.slug = lower(p_slug)
    and c.status = 'active' and c.visibility <> 'private'
    and (c.deadline is null or c.deadline > now())
    and c.payout_number is not null;
$$;

-- ---------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------
revoke execute on function public.server_gift_alert(text, text) from public;
revoke execute on function public.server_pending_reminders(text) from public;
revoke execute on function public.server_log_alert(text, uuid, uuid, text, text, boolean, text) from public;
revoke execute on function public.server_issue_payout_code(text, uuid, text) from public;
revoke execute on function public.verify_payout_code(text, text) from public, anon;
revoke execute on function public.payout_number_verified(text) from public, anon;
revoke execute on function private.payout_verified(uuid, text) from public, anon, authenticated;
revoke execute on function private.code_hash(uuid, text, text) from public, anon, authenticated;

-- Server-secret functions are called with the public key and no session.
grant execute on function public.server_gift_alert(text, text) to anon, authenticated;
grant execute on function public.server_pending_reminders(text) to anon, authenticated;
grant execute on function public.server_log_alert(text, uuid, uuid, text, text, boolean, text) to anon, authenticated;
grant execute on function public.server_issue_payout_code(text, uuid, text) to anon, authenticated;
grant execute on function public.verify_payout_code(text, text) to authenticated;
grant execute on function public.payout_number_verified(text) to authenticated;
