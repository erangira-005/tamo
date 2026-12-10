-- =====================================================================
-- tamo on Supabase: tables, security rules and functions
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is safe to run again: it drops and recreates tamo's own objects.
-- (Running it again DELETES tamo's data, so only do that while testing.)
-- =====================================================================
--
-- How the security works (read this first):
--
-- * The website talks to Supabase straight from the browser, using the
--   public "anon" key. Anyone can see that key, so the DATABASE must decide
--   what each person is allowed to do.
-- * Every table has Row Level Security (RLS) switched on. With RLS on and no
--   policy, nobody can read or write a table through the API.
-- * Guests never touch the tables directly. They call FUNCTIONS
--   (get_list, give_gift, offer_wish). Each function checks its input and
--   returns only what guests may see; the address is never included.
-- * Celebrants log in with Supabase Auth. auth.uid() is the id of whoever is
--   logged in. Policies let owners read their own rows, and owner-only
--   functions (create_list, my_dashboard, thank_contribution) check it.
--
-- Errors: functions raise errors with codes like 'PT404'. Supabase's API turns
-- PTxyz into HTTP status xyz (PT404 -> 404 Not Found), and the website shows
-- the message.
-- =====================================================================

drop function if exists public.get_list(text);
drop function if exists public.give_gift(text, bigint, integer, text, text, boolean, text, text);
drop function if exists public.offer_wish(text, bigint, text, text);
drop function if exists public.create_list(jsonb);
drop function if exists public.my_dashboard();
drop function if exists public.thank_contribution(bigint);
drop function if exists public.tamo_gifts(bigint);
drop function if exists public.tamo_make_slug(text);
drop function if exists public.tamo_text(text, text, integer, boolean);
drop function if exists public.tamo_reference();
drop table if exists public.contributions;
drop table if exists public.gifts;
drop table if exists public.list_private;
drop table if exists public.lists;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

-- One wedding registry or birthday wishlist.
create table public.lists (
  id          bigint generated always as identity primary key,
  owner_id    uuid references auth.users(id) on delete cascade,  -- null for the demo lists
  slug        text not null unique check (slug ~ '^[a-z0-9-]{1,60}$'),  -- the link: ?list=aline-eric
  type        text not null check (type in ('wedding', 'birthday')),
  names       text not null check (char_length(names) between 1 and 80),
  headline    text check (char_length(headline) <= 80),
  event_date  date not null,
  city        text check (char_length(city) <= 60),
  note        text check (char_length(note) <= 500),
  verified    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Private details live in their own table so guests can never read them.
create table public.list_private (
  list_id  bigint primary key references public.lists(id) on delete cascade,
  address  text check (char_length(address) <= 300)
);

-- What's on a list. kind: item (bought and delivered), group (shared item),
-- fund (cash goal) or wish (a favour, free).
create table public.gifts (
  id        bigint generated always as identity primary key,
  list_id   bigint not null references public.lists(id) on delete cascade,
  kind      text not null check (kind in ('item', 'group', 'fund', 'wish')),
  name      text not null check (char_length(name) between 1 and 100),
  icon      text not null default 'gift',
  tone      text not null default 'pink',
  price     integer check (price > 0),     -- item / group, in RWF
  goal      integer check (goal > 0),      -- fund, in RWF
  detail    text check (char_length(detail) <= 200),
  featured  boolean not null default false,
  position  integer not null default 0
);

-- Every gift a guest gives. "raised" and "taken" are worked out from these
-- rows when needed, never stored twice.
create table public.contributions (
  id           bigint generated always as identity primary key,
  list_id      bigint not null references public.lists(id) on delete cascade,
  gift_id      bigint references public.gifts(id) on delete set null,  -- null = plain money gift
  giver_name   text not null check (char_length(giver_name) between 1 and 80),
  amount       integer not null default 0 check (amount >= 0),
  message      text check (char_length(message) <= 500),
  hide_amount  boolean not null default false,
  method       text check (method in ('MTN MoMo', 'Airtel Money', 'Card')),
  reference    text not null unique,
  status       text not null default 'paid' check (status in ('pending', 'paid', 'failed')),
  delivery     text check (delivery in ('ordered', 'on_its_way', 'delivered')),
  thanked      boolean not null default false,
  created_at   timestamptz not null default now()
);

create index on public.gifts (list_id);
create index on public.contributions (list_id);
create index on public.contributions (gift_id);
create index on public.lists (owner_id);

-- ---------------------------------------------------------------------
-- Row Level Security: owners can read their own rows; nobody else can
-- read the tables directly. Guests go through the functions below.
-- ---------------------------------------------------------------------

alter table public.lists         enable row level security;
alter table public.list_private  enable row level security;
alter table public.gifts         enable row level security;
alter table public.contributions enable row level security;

revoke all on public.lists, public.list_private, public.gifts, public.contributions from anon;

create policy "owners read their lists" on public.lists
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "owners update their lists" on public.lists
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owners delete their lists" on public.lists
  for delete to authenticated using (owner_id = (select auth.uid()));

create policy "owners manage their private details" on public.list_private
  for all to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.lists l where l.id = list_id and l.owner_id = (select auth.uid())));

create policy "owners manage their gifts" on public.gifts
  for all to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.lists l where l.id = list_id and l.owner_id = (select auth.uid())));

create policy "owners read gifts given to them" on public.contributions
  for select to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.owner_id = (select auth.uid())));

-- ---------------------------------------------------------------------
-- Small helpers (internal: the website can't call these)
-- ---------------------------------------------------------------------

-- Checks a piece of text: trims it, enforces required and max length.
create function public.tamo_text(p_value text, p_field text, p_max integer, p_required boolean default true)
returns text language plpgsql immutable as $$
declare v text := nullif(btrim(coalesce(p_value, '')), '');
begin
  if v is null and p_required then
    raise exception '% is required.', p_field using errcode = 'PT400';
  end if;
  if char_length(v) > p_max then
    raise exception '% must be % characters or fewer.', p_field, p_max using errcode = 'PT400';
  end if;
  return v;
end $$;

-- A payment reference like TM-3F9A1C2B.
create function public.tamo_reference()
returns text language sql volatile as $$
  select 'TM-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))
$$;

-- "Aline & Eric" -> "aline-eric", adding -2, -3… if taken.
create function public.tamo_make_slug(p_names text)
returns text language plpgsql volatile as $$
declare
  v_base text := trim(both '-' from regexp_replace(lower(replace(p_names, '&', ' ')), '[^a-z0-9]+', '-', 'g'));
  v_slug text;
  v_n integer := 2;
begin
  v_base := left(coalesce(nullif(v_base, ''), 'list'), 40);
  v_slug := v_base;
  while exists (select 1 from public.lists l where l.slug = v_slug)
        or v_slug in ('api', 'login', 'create', 'dashboard', 'checkout', 'success', 'registry', 'index', 'admin') loop
    v_slug := v_base || '-' || v_n;
    v_n := v_n + 1;
  end loop;
  return v_slug;
end $$;

-- A list's gifts with progress worked out from paid contributions.
create function public.tamo_gifts(p_list_id bigint)
returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(g order by g.position, g.id), '[]'::jsonb)
  from (
    select
      gi.id, gi.kind, gi.name, gi.icon, gi.tone, gi.detail, gi.featured, gi.price, gi.goal, gi.position,
      coalesce(t.raised, 0) as raised,
      coalesce(t.givers, 0) as givers,
      case when coalesce(gi.goal, gi.price) is null then null
           else greatest(0, coalesce(gi.goal, gi.price) - coalesce(t.raised, 0)) end as remaining,
      case
        when gi.kind = 'item' and coalesce(t.givers, 0) > 0 then t.first_giver
        when gi.kind = 'group' and coalesce(t.raised, 0) >= gi.price then 'friends'
      end as "takenBy"
    from public.gifts gi
    left join lateral (
      select sum(c.amount)::integer as raised,
             count(*)::integer as givers,
             (array_agg(c.giver_name order by c.id))[1] as first_giver
      from public.contributions c
      where c.gift_id = gi.id and c.status = 'paid'
    ) t on true
    where gi.list_id = p_list_id
  ) g
$$;

-- ---------------------------------------------------------------------
-- Guest functions (anyone with the link)
-- ---------------------------------------------------------------------

-- A list as guests see it. Never includes the address or the owner.
create function public.get_list(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l public.lists;
begin
  select * into l from public.lists where slug = lower(p_slug);
  if not found then
    raise exception 'We couldn’t find that list. Check the link and try again.' using errcode = 'PT404';
  end if;
  return jsonb_build_object(
    'slug', l.slug, 'type', l.type, 'names', l.names, 'headline', l.headline,
    'date', l.event_date, 'city', l.city, 'note', l.note, 'verified', l.verified,
    'gifts', public.tamo_gifts(l.id)
  );
end $$;

-- A guest gives money or buys an item. p_gift_id null = plain money gift.
-- PAYMENTS ARE SIMULATED: every payment succeeds, except numbers ending 0000.
-- With real payments, this would save the gift as 'pending' and an Edge
-- Function receiving the provider's webhook would mark it 'paid'.
create function public.give_gift(
  p_slug text, p_gift_id bigint, p_amount integer, p_name text,
  p_message text, p_hide boolean, p_method text, p_account text
)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  l public.lists;
  g public.gifts;
  v_amount integer;
  v_digits text := regexp_replace(coalesce(p_account, ''), '\D', '', 'g');
  v_ref text := public.tamo_reference();
  v_name text := public.tamo_text(p_name, 'Your name', 80);
  v_message text := public.tamo_text(p_message, 'Message', 500, false);
  v_gift jsonb;
begin
  select * into l from public.lists where slug = lower(p_slug);
  if not found then
    raise exception 'We couldn’t find that list.' using errcode = 'PT404';
  end if;

  if p_gift_id is not null then
    -- "for update" locks the gift row so two guests can't buy the same item at once.
    select * into g from public.gifts where id = p_gift_id and list_id = l.id for update;
    if not found then
      raise exception 'That gift isn’t on this list.' using errcode = 'PT400';
    end if;
    if g.kind = 'wish' then
      raise exception 'Wishes are granted with an offer, not a payment.' using errcode = 'PT400';
    end if;
  end if;

  if g.kind = 'item' then
    if exists (select 1 from public.contributions where gift_id = g.id and status = 'paid') then
      raise exception 'Someone has already bought this gift. Please pick another one.' using errcode = 'PT409';
    end if;
    v_amount := g.price;  -- items cost their price, whatever the browser sent
  else
    if p_amount is null or p_amount < 500 then
      raise exception 'Amount must be at least 500 RWF.' using errcode = 'PT400';
    end if;
    if p_amount > 50000000 then
      raise exception 'Amount is too large.' using errcode = 'PT400';
    end if;
    v_amount := p_amount;
  end if;

  if p_method is null or p_method not in ('MTN MoMo', 'Airtel Money', 'Card') then
    raise exception 'Payment method must be MTN MoMo, Airtel Money or Card.' using errcode = 'PT400';
  end if;
  if (p_method = 'Card' and char_length(v_digits) not between 12 and 19)
     or (p_method <> 'Card' and char_length(v_digits) not between 9 and 12) then
    raise exception 'Please enter a valid % number.', case when p_method = 'Card' then 'card' else 'phone' end
      using errcode = 'PT400';
  end if;

  -- Simulated payment provider.
  if v_digits like '%0000' then
    raise exception 'The payment didn’t go through. Please check the number and try again.' using errcode = 'PT402';
  end if;

  insert into public.contributions
    (list_id, gift_id, giver_name, amount, message, hide_amount, method, reference, status, delivery)
  values
    (l.id, g.id, v_name, v_amount, v_message, coalesce(p_hide, false), p_method, v_ref, 'paid',
     case when g.kind = 'item' then 'ordered' end);

  if g.id is not null then
    select e into v_gift from jsonb_array_elements(public.tamo_gifts(l.id)) e where (e->>'id')::bigint = g.id;
  end if;

  return jsonb_build_object(
    'reference', v_ref, 'status', 'paid', 'amount', v_amount, 'method', p_method,
    'gift', v_gift,
    'list', jsonb_build_object('slug', l.slug, 'names', l.names, 'type', l.type)
  );
end $$;

-- A guest offers to grant a wish.
create function public.offer_wish(p_slug text, p_gift_id bigint, p_name text, p_message text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  l public.lists;
  g public.gifts;
  v_name text := public.tamo_text(p_name, 'Your name', 80);
begin
  select * into l from public.lists where slug = lower(p_slug);
  if not found then
    raise exception 'We couldn’t find that list.' using errcode = 'PT404';
  end if;
  select * into g from public.gifts where id = p_gift_id and list_id = l.id;
  if not found or g.kind <> 'wish' then
    raise exception 'That wish isn’t on this list.' using errcode = 'PT400';
  end if;
  insert into public.contributions (list_id, gift_id, giver_name, amount, message, reference, status)
  values (l.id, g.id, v_name, 0, public.tamo_text(p_message, 'Message', 500, false), public.tamo_reference(), 'paid');
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------
-- Celebrant functions (must be logged in)
-- ---------------------------------------------------------------------

-- Creates a list with its gifts. Everything is saved together or not at all,
-- because a function runs inside one transaction.
-- p_list: { type, names, headline?, date, city?, note?, address?, gifts: [{ kind, name, amount?, detail? }] }
create function public.create_list(p_list jsonb)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_type text := p_list->>'type';
  v_names text;
  v_slug text;
  v_list_id bigint;
  v_date date;
  v_gift jsonb;
  v_kind text;
  v_amount integer;
  v_i integer := 0;
  v_first_fund boolean := true;
  v_tones text[] := array['pink', 'blue', 'gold', 'green'];
begin
  if v_user is null then
    raise exception 'Please log in first.' using errcode = 'PT401';
  end if;
  if v_type is null or v_type not in ('wedding', 'birthday') then
    raise exception 'Type must be wedding or birthday.' using errcode = 'PT400';
  end if;
  v_names := public.tamo_text(p_list->>'names', case when v_type = 'wedding' then 'Your names' else 'Name' end, 80);
  if coalesce(p_list->>'date', '') ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      v_date := (p_list->>'date')::date;
    exception when others then
      v_date := null;
    end;
  end if;
  if v_date is null then
    raise exception 'Date must be a date like 2027-03-20.' using errcode = 'PT400';
  end if;
  if jsonb_typeof(p_list->'gifts') <> 'array' or jsonb_array_length(p_list->'gifts') = 0 then
    raise exception 'Add at least one gift to your list.' using errcode = 'PT400';
  end if;
  if jsonb_array_length(p_list->'gifts') > 100 then
    raise exception 'A list can have up to 100 gifts.' using errcode = 'PT400';
  end if;

  v_slug := public.tamo_make_slug(v_names);
  insert into public.lists (owner_id, slug, type, names, headline, event_date, city, note)
  values (
    v_user, v_slug, v_type, v_names,
    coalesce(public.tamo_text(p_list->>'headline', 'Headline', 80, false),
             case when v_type = 'birthday' then v_names || '’s birthday' end),
    v_date,
    public.tamo_text(p_list->>'city', 'City', 60, false),
    coalesce(public.tamo_text(p_list->>'note', 'Note', 500, false),
             case when v_type = 'wedding'
                  then 'Your presence is the best gift. If you’d like to give more, here are a few things we’d love.'
                  else 'A few things I’d love this year. Thank you for celebrating with me!' end)
  )
  returning id into v_list_id;

  insert into public.list_private (list_id, address)
  values (v_list_id, public.tamo_text(p_list->>'address', 'Delivery address', 300, false));

  for v_gift in select * from jsonb_array_elements(p_list->'gifts') loop
    v_kind := v_gift->>'kind';
    if v_kind is null or v_kind not in ('item', 'group', 'fund', 'wish') then
      raise exception 'Gift % has an unknown type.', v_i + 1 using errcode = 'PT400';
    end if;
    v_amount := null;
    if v_kind <> 'wish' then
      begin
        v_amount := (v_gift->>'amount')::integer;
      exception when others then
        v_amount := null;
      end;
      if v_amount is null or v_amount < 1000 then
        raise exception '“%” needs an amount of at least 1,000 RWF.', coalesce(v_gift->>'name', 'Gift') using errcode = 'PT400';
      end if;
    end if;
    insert into public.gifts (list_id, kind, name, icon, tone, price, goal, detail, featured, position)
    values (
      v_list_id, v_kind,
      public.tamo_text(v_gift->>'name', 'Gift name', 100),
      case v_kind when 'fund' then 'money' when 'wish' then 'star' else 'gift' end,
      v_tones[(v_i % 4) + 1],
      case when v_kind in ('item', 'group') then v_amount end,
      case when v_kind = 'fund' then v_amount end,
      public.tamo_text(v_gift->>'detail', 'Detail', 200, false),
      v_kind = 'fund' and v_first_fund,
      v_i
    );
    if v_kind = 'fund' then v_first_fund := false; end if;
    v_i := v_i + 1;
  end loop;

  return v_slug;
end $$;

-- Everything the celebrant's dashboard needs, for their newest list.
create function public.my_dashboard()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  l public.lists;
  v_name text;
  v_gifts jsonb;
begin
  if v_user is null then
    raise exception 'Please log in first.' using errcode = 'PT401';
  end if;
  select coalesce(nullif(raw_user_meta_data->>'name', ''), split_part(email, '@', 1)) into v_name
  from auth.users where id = v_user;

  select * into l from public.lists where owner_id = v_user order by id desc limit 1;
  if not found then
    return jsonb_build_object('user', jsonb_build_object('name', v_name), 'list', null);
  end if;
  v_gifts := public.tamo_gifts(l.id);

  return jsonb_build_object(
    'user', jsonb_build_object('name', v_name),
    'list', jsonb_build_object(
      'slug', l.slug, 'type', l.type, 'names', l.names, 'date', l.event_date, 'city', l.city,
      'address', (select address from public.list_private where list_id = l.id)
    ),
    'gifts', v_gifts,
    'stats', (
      select jsonb_build_object(
        'cashRaised', coalesce(sum(c.amount) filter (where g.kind is distinct from 'item'), 0),
        -- Funds and plain money gifts can be withdrawn; group gifts are held
        -- until fully funded, then tamo orders the item.
        'withdrawable', coalesce(sum(c.amount) filter (where g.kind = 'fund' or c.gift_id is null), 0),
        'guests', count(distinct lower(c.giver_name)),
        'itemsGifted', (select count(*) from jsonb_array_elements(v_gifts) e
                        where e->>'kind' in ('item', 'group') and e->>'takenBy' is not null),
        'itemsTotal', (select count(*) from jsonb_array_elements(v_gifts) e where e->>'kind' in ('item', 'group'))
      )
      from public.contributions c left join public.gifts g on g.id = c.gift_id
      where c.list_id = l.id and c.status = 'paid'
    ),
    'recent', coalesce((
      select jsonb_agg(r order by r.id desc) from (
        select c.id, c.giver_name as "giverName", g.name as "giftName", g.kind as "giftKind",
               case when c.hide_amount then null else c.amount end as amount,
               c.message, c.delivery, c.thanked, c.created_at as "createdAt"
        from public.contributions c left join public.gifts g on g.id = c.gift_id
        where c.list_id = l.id and c.status = 'paid'
        order by c.id desc limit 10
      ) r
    ), '[]'::jsonb)
  );
end $$;

-- Mark a gift as thanked (only on your own list).
create function public.thank_contribution(p_id bigint)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Please log in first.' using errcode = 'PT401';
  end if;
  update public.contributions c set thanked = true
  from public.lists l
  where c.id = p_id and l.id = c.list_id and l.owner_id = auth.uid();
  if not found then
    raise exception 'Gift not found.' using errcode = 'PT404';
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------
-- Who may call which function
-- ---------------------------------------------------------------------

-- Only tamo's own functions are touched, so other things in your project are safe.
revoke execute on function public.tamo_text(text, text, integer, boolean) from public, anon, authenticated;
revoke execute on function public.tamo_reference() from public, anon, authenticated;
revoke execute on function public.tamo_make_slug(text) from public, anon, authenticated;
revoke execute on function public.tamo_gifts(bigint) from public, anon, authenticated;
revoke execute on function public.get_list(text) from public;
revoke execute on function public.give_gift(text, bigint, integer, text, text, boolean, text, text) from public;
revoke execute on function public.offer_wish(text, bigint, text, text) from public;
revoke execute on function public.create_list(jsonb) from public, anon;
revoke execute on function public.my_dashboard() from public, anon;
revoke execute on function public.thank_contribution(bigint) from public, anon;

grant execute on function public.get_list(text) to anon, authenticated;
grant execute on function public.give_gift(text, bigint, integer, text, text, boolean, text, text) to anon, authenticated;
grant execute on function public.offer_wish(text, bigint, text, text) to anon, authenticated;
grant execute on function public.create_list(jsonb) to authenticated;
grant execute on function public.my_dashboard() to authenticated;
grant execute on function public.thank_contribution(bigint) to authenticated;
