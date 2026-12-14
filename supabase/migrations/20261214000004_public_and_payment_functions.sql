-- =====================================================================
-- 0004 — Functions the app calls through supabase.rpc(...)
--
-- PUBLIC (anyone, including contributors without an account):
--   get_public_campaign(slug)     safe campaign page data
--   list_public_campaigns(...)    explore page
--   get_receipt(reference)        receipt, ONLY after confirmed success
--   get_payment_status(reference) minimal status for the pending page
--   report_campaign(...)          flag a campaign for review
--
-- SERVER-ONLY (require the server secret; called from Next.js route handlers):
--   start_contribution(...)       create pending contribution + transaction
--   record_payment_result(...)    apply a verified provider result
--
-- ADMIN (require profiles.role = 'admin'):
--   admin_overview(), admin_set_campaign_status(...),
--   admin_set_verification(...), admin_update_report(...)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Server secret check
-- ---------------------------------------------------------------------
create or replace function private.assert_server_secret(p_secret text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_hash text;
begin
  select value_hash into v_hash from private.server_config where key = 'payments_server_secret';
  if v_hash is null
     or p_secret is null
     or encode(extensions.digest(p_secret, 'sha256'), 'hex') <> v_hash then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end;
$$;

create or replace function private.new_payment_reference()
returns text language sql volatile set search_path = '' as $$
  select 'TM-' || upper(encode(extensions.gen_random_bytes(8), 'hex'));
$$;

-- How a contributor's name appears publicly, respecting both the
-- contributor's anonymous choice and the campaign's privacy setting.
create or replace function private.public_name(p_name text, p_is_anonymous boolean, p_show_names boolean)
returns text language sql immutable set search_path = '' as $$
  select case when p_is_anonymous or not p_show_names then 'Anonymous' else p_name end;
$$;

-- Can a campaign currently be viewed publicly?
create or replace function private.can_view_campaign(c public.campaigns)
returns boolean language sql stable security definer set search_path = '' as $$
  -- coalesce: for logged-out visitors auth.uid() is NULL, and NULL must
  -- mean "no", never "unknown" (which `not` would turn into a pass).
  select coalesce(c.owner_id = auth.uid(), false)
    or public.is_admin()
    or (c.visibility in ('public', 'unlisted') and c.status in ('active', 'paused', 'completed'));
$$;

-- ---------------------------------------------------------------------
-- get_public_campaign: everything the public page needs, nothing private.
-- Contributor emails and phone numbers are NEVER returned.
-- ---------------------------------------------------------------------
create or replace function public.get_public_campaign(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  c public.campaigns;
  v_result jsonb;
begin
  select * into c from public.campaigns where slug = lower(p_slug);
  if not found or not private.can_view_campaign(c) then
    return null;
  end if;

  select jsonb_build_object(
    'id', c.id,
    'slug', c.slug,
    'title', c.title,
    'description', c.description,
    'campaign_type', c.campaign_type,
    'event_category', c.event_category,
    'target_amount', c.target_amount,
    'currency', c.currency,
    'cover_image_url', c.cover_image_url,
    'visibility', c.visibility,
    'status', c.status,
    'event_date', c.event_date,
    'location', c.location,
    'deadline', c.deadline,
    'is_demo', c.is_demo,
    'verification_status', c.verification_status,
    'show_contributor_names', c.show_contributor_names,
    'show_contribution_amounts', c.show_contribution_amounts,
    'is_owner', coalesce(c.owner_id = auth.uid(), false),
    'accepts_contributions', c.status = 'active' and c.visibility <> 'private'
                             and (c.deadline is null or c.deadline > now()),
    'organizer', (select jsonb_build_object('name', p.full_name, 'avatar_url', p.avatar_url)
                  from public.profiles p where p.id = c.owner_id),
    'raised_amount', (select coalesce(sum(amount), 0) from public.contributions
                      where campaign_id = c.id and status = 'successful'),
    'contributor_count', (select count(*) from public.contributions
                          where campaign_id = c.id and status = 'successful'),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id,
        'title', i.title,
        'description', i.description,
        'item_type', i.item_type,
        'target_amount', i.target_amount,
        'image_url', i.image_url,
        'external_product_url', i.external_product_url,
        'status', i.status,
        'raised_amount', coalesce(s.raised, 0),
        'contributor_count', coalesce(s.n, 0)
      ) order by i.display_order, i.created_at)
      from public.campaign_items i
      left join lateral (
        select sum(k.amount) as raised, count(*) as n from public.contributions k
        where k.campaign_item_id = i.id and k.status = 'successful'
      ) s on true
      where i.campaign_id = c.id and i.status <> 'archived'
    ), '[]'::jsonb),
    'supporters', coalesce((
      select jsonb_agg(row_to_json(t)::jsonb)
      from (
        select
          private.public_name(k.contributor_name, k.is_anonymous, c.show_contributor_names) as name,
          case when c.show_contribution_amounts then k.amount end as amount,
          k.message,
          (select title from public.campaign_items where id = k.campaign_item_id) as item_title,
          k.confirmed_at
        from public.contributions k
        where k.campaign_id = c.id and k.status = 'successful'
        order by k.confirmed_at desc
        limit 30
      ) t
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------
-- list_public_campaigns: only PUBLIC visibility, active or completed
-- ---------------------------------------------------------------------
create or replace function public.list_public_campaigns(
  p_type text default null, p_search text default null, p_limit integer default 24
) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(row_to_json(t)::jsonb), '[]'::jsonb) from (
    select
      c.slug, c.title, c.campaign_type, c.event_category, c.cover_image_url,
      c.target_amount, c.currency, c.status, c.is_demo, c.event_date,
      (select coalesce(sum(amount), 0) from public.contributions
       where campaign_id = c.id and status = 'successful') as raised_amount,
      (select count(*) from public.contributions
       where campaign_id = c.id and status = 'successful') as contributor_count
    from public.campaigns c
    where c.visibility = 'public'
      and c.status in ('active', 'completed')
      and (p_type is null or c.campaign_type = p_type)
      and (p_search is null or p_search = ''
           or c.title ilike '%' || replace(replace(p_search, '%', ''), '_', '') || '%')
    order by c.published_at desc nulls last
    limit least(greatest(coalesce(p_limit, 24), 1), 60)
  ) t;
$$;

-- ---------------------------------------------------------------------
-- start_contribution: step 1+2 of the payment workflow.
-- Creates a PENDING contribution and its PENDING transaction atomically.
-- Idempotent: calling again with the same key returns the same transaction.
-- ---------------------------------------------------------------------
create or replace function public.start_contribution(
  p_server_secret text,
  p_slug text,
  p_campaign_item_id uuid,
  p_amount bigint,
  p_contributor_name text,
  p_contributor_email text,
  p_contributor_phone text,
  p_message text,
  p_is_anonymous boolean,
  p_payment_method text,
  p_provider_name text,
  p_idempotency_key text
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.campaigns;
  v_item public.campaign_items;
  v_existing public.transactions;
  v_item_raised bigint;
  v_contribution_id uuid;
  v_tx public.transactions;
begin
  perform private.assert_server_secret(p_server_secret);

  -- Idempotency: a retry (double tap, network retry) returns the original.
  select * into v_existing from public.transactions where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.amount <> p_amount then
      raise exception 'Idempotency key reused with different details' using errcode = '22023';
    end if;
    return jsonb_build_object('transaction_id', v_existing.id, 'reference', v_existing.provider_reference,
      'status', v_existing.status, 'amount', v_existing.amount, 'currency', v_existing.currency,
      'is_new', false);
  end if;

  -- Lock the campaign row so concurrent checkouts see consistent totals.
  select * into c from public.campaigns where slug = lower(p_slug) for update;
  if not found then
    raise exception 'Campaign not found' using errcode = 'P0002';
  end if;
  if c.status <> 'active' or c.visibility = 'private' then
    raise exception 'This campaign is not accepting contributions' using errcode = '22023';
  end if;
  if c.deadline is not null and c.deadline <= now() then
    raise exception 'The contribution deadline has passed' using errcode = '22023';
  end if;
  if p_amount is null or p_amount < 100 or p_amount > 50000000 then
    raise exception 'Amount must be between 100 and 50,000,000' using errcode = '22023';
  end if;
  if p_payment_method not in ('mtn_momo', 'airtel_money', 'card') then
    raise exception 'Unsupported payment method' using errcode = '22023';
  end if;
  if char_length(trim(coalesce(p_contributor_name, ''))) = 0 then
    raise exception 'Name is required' using errcode = '22023';
  end if;

  if p_campaign_item_id is not null then
    select * into v_item from public.campaign_items
    where id = p_campaign_item_id and campaign_id = c.id and status <> 'archived';
    if not found then
      raise exception 'That gift or category is not part of this campaign' using errcode = '22023';
    end if;
    if v_item.item_type = 'wishlist_item' then
      select coalesce(sum(amount), 0) into v_item_raised from public.contributions
      where campaign_item_id = v_item.id and status = 'successful';
      if v_item_raised >= v_item.target_amount then
        raise exception 'This gift is already fully funded' using errcode = '22023';
      end if;
      if p_amount > v_item.target_amount - v_item_raised then
        raise exception 'Amount is more than the % still needed', v_item.target_amount - v_item_raised
          using errcode = '22023';
      end if;
    end if;
  end if;

  insert into public.contributions (
    campaign_id, campaign_item_id, contributor_name, contributor_email, contributor_phone,
    amount, currency, message, is_anonymous, status, is_demo
  ) values (
    c.id, p_campaign_item_id, left(trim(p_contributor_name), 80),
    nullif(left(trim(coalesce(p_contributor_email, '')), 254), ''),
    nullif(left(trim(coalesce(p_contributor_phone, '')), 30), ''),
    p_amount, c.currency, nullif(left(trim(coalesce(p_message, '')), 500), ''),
    coalesce(p_is_anonymous, false), 'pending', p_provider_name = 'mock'
  ) returning id into v_contribution_id;

  insert into public.transactions (
    contribution_id, provider_name, provider_reference, payment_method,
    amount, currency, status, idempotency_key, is_demo
  ) values (
    v_contribution_id, p_provider_name, private.new_payment_reference(), p_payment_method,
    p_amount, c.currency, 'pending', p_idempotency_key, p_provider_name = 'mock'
  ) returning * into v_tx;

  perform private.write_audit('payment.started', 'transaction', v_tx.id,
    jsonb_build_object('campaign_id', c.id, 'amount', p_amount, 'provider', p_provider_name));

  return jsonb_build_object('transaction_id', v_tx.id, 'reference', v_tx.provider_reference,
    'status', v_tx.status, 'amount', v_tx.amount, 'currency', v_tx.currency, 'is_new', true);
end;
$$;

-- ---------------------------------------------------------------------
-- record_payment_result: steps 5–8. Called by our server AFTER it has
-- verified the provider's result (signature / status query).
--   * Duplicate provider events are ignored (payment_events unique key).
--   * Final states are never overwritten.
--   * Amount/currency must match what we asked for.
-- ---------------------------------------------------------------------
create or replace function public.record_payment_result(
  p_server_secret text,
  p_provider_name text,
  p_provider_event_id text,
  p_provider_reference text,
  p_status text,
  p_provider_transaction_id text default null,
  p_amount bigint default null,
  p_currency text default null,
  p_failure_reason text default null
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tx public.transactions;
  v_contribution public.contributions;
  v_campaign public.campaigns;
  v_status text := p_status;
  v_reason text := p_failure_reason;
  v_outcome text;
  v_item_raised bigint;
  v_item_target bigint;
begin
  perform private.assert_server_secret(p_server_secret);

  if p_status not in ('successful', 'failed', 'pending') then
    raise exception 'Unknown payment status %', p_status using errcode = '22023';
  end if;

  select * into v_tx from public.transactions
  where provider_reference = p_provider_reference for update;
  if not found or v_tx.provider_name <> p_provider_name then
    raise exception 'Unknown payment reference' using errcode = 'P0002';
  end if;

  -- Duplicate webhook / event? Record nothing new and report it.
  begin
    insert into public.payment_events (provider_name, provider_event_id, provider_reference, reported_status, outcome)
    values (p_provider_name, p_provider_event_id, p_provider_reference, p_status, 'received');
  exception when unique_violation then
    perform private.write_audit('payment.duplicate_event_ignored', 'transaction', v_tx.id,
      jsonb_build_object('event_id', p_provider_event_id));
    return jsonb_build_object('outcome', 'duplicate', 'status', v_tx.status, 'reference', v_tx.provider_reference);
  end;

  if v_tx.status <> 'pending' then
    -- Already final: never silently change a confirmed record.
    perform private.write_audit('payment.late_event_ignored', 'transaction', v_tx.id,
      jsonb_build_object('current', v_tx.status, 'reported', p_status));
    return jsonb_build_object('outcome', 'unchanged', 'status', v_tx.status, 'reference', v_tx.provider_reference);
  end if;

  if v_status = 'pending' then
    return jsonb_build_object('outcome', 'unchanged', 'status', 'pending', 'reference', v_tx.provider_reference);
  end if;

  -- Never trust a success that doesn't match what we charged.
  if v_status = 'successful'
     and ((p_amount is not null and p_amount <> v_tx.amount)
          or (p_currency is not null and p_currency <> v_tx.currency)) then
    v_status := 'failed';
    v_reason := 'Amount or currency mismatch reported by provider';
  end if;

  update public.transactions set
    status = v_status,
    provider_transaction_id = coalesce(p_provider_transaction_id, provider_transaction_id),
    failure_reason = case when v_status = 'failed' then left(coalesce(v_reason, 'Payment was not completed'), 300) end,
    confirmed_at = case when v_status = 'successful' then now() end
  where id = v_tx.id;

  update public.contributions set
    status = v_status,
    confirmed_at = case when v_status = 'successful' then now() end
  where id = v_tx.contribution_id
  returning * into v_contribution;

  v_outcome := 'updated';
  perform private.write_audit('payment.' || v_status, 'transaction', v_tx.id,
    jsonb_build_object('amount', v_tx.amount, 'provider', p_provider_name, 'event_id', p_provider_event_id,
                       'reason', v_reason));

  if v_status = 'successful' then
    select * into v_campaign from public.campaigns where id = v_contribution.campaign_id;

    -- Mark a wishlist item funded once confirmed money reaches its target.
    if v_contribution.campaign_item_id is not null then
      select i.target_amount, coalesce(sum(k.amount), 0) into v_item_target, v_item_raised
      from public.campaign_items i
      left join public.contributions k on k.campaign_item_id = i.id and k.status = 'successful'
      where i.id = v_contribution.campaign_item_id and i.item_type = 'wishlist_item'
      group by i.target_amount;
      if v_item_target is not null and v_item_raised >= v_item_target then
        update public.campaign_items set status = 'funded'
        where id = v_contribution.campaign_item_id and status = 'active';
      end if;
    end if;

    insert into public.notifications (user_id, title, message, notification_type, link)
    select v_campaign.owner_id,
           'New contribution',
           private.public_name(v_contribution.contributor_name, v_contribution.is_anonymous, true)
             || ' contributed ' || v_contribution.currency || ' ' || to_char(v_contribution.amount, 'FM999,999,999,999')
             || ' to ' || v_campaign.title
             || case when v_contribution.is_demo then ' (demo payment)' else '' end,
           'contribution',
           '/dashboard/contributions'
    from public.profiles p
    where p.id = v_campaign.owner_id and p.notify_on_contribution;
  end if;

  return jsonb_build_object('outcome', v_outcome, 'status', v_status, 'reference', v_tx.provider_reference);
end;
$$;

-- ---------------------------------------------------------------------
-- get_payment_status: for the pending page. No personal data.
-- ---------------------------------------------------------------------
create or replace function public.get_payment_status(p_reference text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'reference', t.provider_reference,
    'status', t.status,
    'is_demo', t.is_demo,
    'campaign_slug', c.slug,
    'campaign_title', c.title,
    'failure_reason', t.failure_reason,
    'provider_name', t.provider_name,
    'created_at', t.created_at
  )
  from public.transactions t
  join public.contributions k on k.id = t.contribution_id
  join public.campaigns c on c.id = k.campaign_id
  where t.provider_reference = p_reference;
$$;

-- ---------------------------------------------------------------------
-- get_receipt: ONLY returns data when the payment is confirmed successful.
-- ---------------------------------------------------------------------
create or replace function public.get_receipt(p_reference text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'reference', t.provider_reference,
    'amount', t.amount,
    'currency', t.currency,
    'payment_method', t.payment_method,
    'is_demo', t.is_demo,
    'confirmed_at', t.confirmed_at,
    'contributor_name', k.contributor_name,
    'is_anonymous', k.is_anonymous,
    'message', k.message,
    'item_title', (select title from public.campaign_items where id = k.campaign_item_id),
    'campaign_title', c.title,
    'campaign_slug', c.slug,
    'thank_you_message', c.thank_you_message,
    'organizer_name', (select full_name from public.profiles where id = c.owner_id)
  )
  from public.transactions t
  join public.contributions k on k.id = t.contribution_id
  join public.campaigns c on c.id = k.campaign_id
  where t.provider_reference = p_reference and t.status = 'successful';
$$;

-- ---------------------------------------------------------------------
-- report_campaign: anyone can flag a visible campaign
-- ---------------------------------------------------------------------
create or replace function public.report_campaign(
  p_slug text, p_reason text, p_description text, p_contact text
) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.campaigns;
  v_id uuid;
begin
  select * into c from public.campaigns where slug = lower(p_slug);
  if not found or not private.can_view_campaign(c) then
    raise exception 'Campaign not found' using errcode = 'P0002';
  end if;
  insert into public.campaign_reports (campaign_id, reason, description, reporter_contact)
  values (c.id, p_reason, nullif(left(trim(coalesce(p_description, '')), 2000), ''),
          nullif(left(trim(coalesce(p_contact, '')), 254), ''))
  returning id into v_id;
  perform private.write_audit('campaign.reported', 'campaign', c.id, jsonb_build_object('report_id', v_id, 'reason', p_reason));
end;
$$;

-- ---------------------------------------------------------------------
-- Admin functions. Every one checks is_admin() on the server side.
-- ---------------------------------------------------------------------
create or replace function private.assert_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_admin();
  return jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'total_campaigns', (select count(*) from public.campaigns),
    'active_campaigns', (select count(*) from public.campaigns where status = 'active'),
    'suspended_campaigns', (select count(*) from public.campaigns where status = 'suspended'),
    'successful_volume_real', (select coalesce(sum(amount), 0) from public.transactions where status = 'successful' and not is_demo),
    'successful_volume_demo', (select coalesce(sum(amount), 0) from public.transactions where status = 'successful' and is_demo),
    'successful_count', (select count(*) from public.transactions where status = 'successful'),
    'pending_transactions', (select count(*) from public.transactions where status = 'pending'),
    'failed_transactions', (select count(*) from public.transactions where status = 'failed'),
    'open_reports', (select count(*) from public.campaign_reports where status in ('open', 'reviewing'))
  );
end;
$$;

create or replace function public.admin_set_campaign_status(p_campaign_id uuid, p_status text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_old text;
  v_owner uuid;
  v_title text;
begin
  perform private.assert_admin();
  if p_status not in ('suspended', 'active', 'paused') then
    raise exception 'Admins can only suspend, reactivate or pause campaigns' using errcode = '22023';
  end if;
  select status, owner_id, title into v_old, v_owner, v_title from public.campaigns where id = p_campaign_id for update;
  if not found then
    raise exception 'Campaign not found' using errcode = 'P0002';
  end if;
  update public.campaigns set status = p_status where id = p_campaign_id;
  perform private.write_audit('admin.campaign_status', 'campaign', p_campaign_id,
    jsonb_build_object('from', v_old, 'to', p_status, 'note', p_note));
  insert into public.notifications (user_id, title, message, notification_type, link)
  values (v_owner,
          case when p_status = 'suspended' then 'Campaign suspended' else 'Campaign status updated' end,
          '"' || v_title || '" is now ' || p_status || coalesce('. Note: ' || nullif(p_note, ''), '.'),
          'moderation', '/dashboard/campaigns');
end;
$$;

create or replace function public.admin_set_verification(p_campaign_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_admin();
  update public.campaigns set verification_status = p_status where id = p_campaign_id;
  if not found then
    raise exception 'Campaign not found' using errcode = 'P0002';
  end if;
  perform private.write_audit('admin.verification', 'campaign', p_campaign_id, jsonb_build_object('status', p_status));
end;
$$;

create or replace function public.admin_update_report(p_report_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_admin();
  update public.campaign_reports set status = p_status where id = p_report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  perform private.write_audit('admin.report_status', 'campaign_report', p_report_id, jsonb_build_object('status', p_status));
end;
$$;

-- ---------------------------------------------------------------------
-- Who may call what. Postgres grants EXECUTE to PUBLIC by default, so
-- revoke first and grant explicitly.
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_public_campaign(text) to anon, authenticated;
grant execute on function public.list_public_campaigns(text, text, integer) to anon, authenticated;
grant execute on function public.get_payment_status(text) to anon, authenticated;
grant execute on function public.get_receipt(text) to anon, authenticated;
grant execute on function public.report_campaign(text, text, text, text) to anon, authenticated;
-- These two check the server secret themselves; the browser never has it.
grant execute on function public.start_contribution(text, text, uuid, bigint, text, text, text, text, boolean, text, text, text) to anon, authenticated;
grant execute on function public.record_payment_result(text, text, text, text, text, text, bigint, text, text) to anon, authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_set_campaign_status(uuid, text, text) to authenticated;
grant execute on function public.admin_set_verification(uuid, text) to authenticated;
grant execute on function public.admin_update_report(uuid, text) to authenticated;

-- Functions used inside RLS policies / triggers must stay callable.
grant usage on schema private to anon, authenticated;
grant execute on function private.is_privileged() to anon, authenticated;
grant execute on function private.set_updated_at() to anon, authenticated;
grant execute on function private.guard_profile() to anon, authenticated;
grant execute on function private.guard_campaign() to anon, authenticated;
grant execute on function private.guard_campaign_item() to anon, authenticated;
grant execute on function private.guard_financial_record() to anon, authenticated;
grant execute on function private.guard_contribution_links() to anon, authenticated;
grant execute on function private.guard_transaction_links() to anon, authenticated;
grant execute on function private.guard_settlement_profile() to anon, authenticated;
grant execute on function private.block_changes() to anon, authenticated;
grant execute on function private.audit_campaign() to anon, authenticated;
grant execute on function private.write_audit(text, text, uuid, jsonb) to authenticated;
