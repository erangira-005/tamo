-- =====================================================================
-- 0002 — Core tables, constraints and indexes.
--
-- Money is stored as BIGINT in the currency's smallest unit. RWF has no
-- sub-unit in practice, so 5000 means RWF 5,000. Never use floats for money.
-- =====================================================================

create schema if not exists private;   -- not exposed through the Supabase API
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- profiles: one row per auth user (created by a trigger on sign-up)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  avatar_url text check (char_length(avatar_url) <= 1000),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'rw', 'fr')),
  -- Roles are never set by the user. See the guard trigger in 0003.
  role text not null default 'organizer' check (role in ('organizer', 'admin')),
  notify_on_contribution boolean not null default true,
  notify_by_email boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- campaigns
-- ---------------------------------------------------------------------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  title text not null check (char_length(title) between 3 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 80),
  description text check (char_length(description) <= 5000),
  campaign_type text not null check (campaign_type in ('event', 'wishlist', 'personal_goal')),
  event_category text check (char_length(event_category) <= 40),
  target_amount bigint not null check (target_amount > 0 and target_amount <= 1000000000000),
  currency text not null default 'RWF' check (currency ~ '^[A-Z]{3}$'),
  cover_image_url text check (char_length(cover_image_url) <= 1000),
  visibility text not null default 'public' check (visibility in ('public', 'unlisted', 'private')),
  status text not null default 'draft'
    check (status in ('draft', 'active', 'paused', 'completed', 'archived', 'suspended')),
  show_contributor_names boolean not null default true,
  show_contribution_amounts boolean not null default true,
  thank_you_message text check (char_length(thank_you_message) <= 500),
  event_date date,
  location text check (char_length(location) <= 160),
  deadline timestamptz,
  -- Seeded demonstration campaigns are flagged so they are never confused
  -- with real campaigns in totals, admin reports or the UI.
  is_demo boolean not null default false,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index campaigns_owner_idx on public.campaigns (owner_id);
create index campaigns_public_listing_idx on public.campaigns (status, visibility, created_at desc);

-- ---------------------------------------------------------------------
-- campaign_items: event expense categories AND wishlist items
-- ---------------------------------------------------------------------
create table public.campaign_items (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  description text check (char_length(description) <= 1000),
  item_type text not null check (item_type in ('expense_category', 'wishlist_item')),
  target_amount bigint not null check (target_amount > 0 and target_amount <= 1000000000000),
  image_url text check (char_length(image_url) <= 1000),
  external_product_url text check (external_product_url ~* '^https?://' and char_length(external_product_url) <= 1000),
  display_order integer not null default 0,
  status text not null default 'active' check (status in ('active', 'funded', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index campaign_items_campaign_idx on public.campaign_items (campaign_id, display_order);

-- ---------------------------------------------------------------------
-- contributions: what a contributor gave (one per checkout attempt)
-- ---------------------------------------------------------------------
create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  -- RESTRICT: a campaign or item that has received money cannot be deleted.
  campaign_id uuid not null references public.campaigns (id) on delete restrict,
  campaign_item_id uuid references public.campaign_items (id) on delete restrict,
  contributor_name text not null check (char_length(contributor_name) between 1 and 80),
  contributor_email text check (char_length(contributor_email) <= 254),
  contributor_phone text check (char_length(contributor_phone) <= 30),
  amount bigint not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  message text check (char_length(message) <= 500),
  is_anonymous boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'successful', 'failed', 'refunded')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create index contributions_campaign_status_idx on public.contributions (campaign_id, status);
create index contributions_item_status_idx on public.contributions (campaign_item_id, status);
create index contributions_created_idx on public.contributions (created_at desc);

-- ---------------------------------------------------------------------
-- transactions: the payment attempt with a provider
-- ---------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null unique references public.contributions (id) on delete restrict,
  provider_name text not null check (char_length(provider_name) <= 40),
  -- Our own reference, sent to the provider and shown on the receipt.
  -- Random and unguessable (see private.new_payment_reference()).
  provider_reference text not null unique,
  provider_transaction_id text,
  payment_method text not null check (payment_method in ('mtn_momo', 'airtel_money', 'card')),
  amount bigint not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending', 'successful', 'failed', 'refunded')),
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 100),
  failure_reason text check (char_length(failure_reason) <= 300),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create index transactions_status_idx on public.transactions (status, created_at desc);

-- Every provider event (webhook) we have processed. The unique constraint is
-- what stops the same webhook from being applied twice.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider_name text not null,
  provider_event_id text not null,
  provider_reference text not null,
  reported_status text not null,
  outcome text not null,
  received_at timestamptz not null default now(),
  unique (provider_name, provider_event_id)
);

-- ---------------------------------------------------------------------
-- settlement_profiles: where an organizer would be paid by a provider.
-- Only a provider-issued reference is stored; never PINs or card data.
-- ---------------------------------------------------------------------
create table public.settlement_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  provider_name text not null check (char_length(provider_name) <= 40),
  provider_account_reference text not null check (char_length(provider_account_reference) <= 120),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index settlement_profiles_owner_idx on public.settlement_profiles (owner_id);

-- ---------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) <= 160),
  message text not null check (char_length(message) <= 1000),
  notification_type text not null default 'info',
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);

-- ---------------------------------------------------------------------
-- campaign_reports: anyone can report a campaign; admins review
-- ---------------------------------------------------------------------
create table public.campaign_reports (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  reporter_contact text check (char_length(reporter_contact) <= 254),
  reason text not null check (reason in ('fraud', 'misleading', 'inappropriate', 'impersonation', 'other')),
  description text check (char_length(description) <= 2000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create index campaign_reports_status_idx on public.campaign_reports (status, created_at desc);

-- ---------------------------------------------------------------------
-- audit_logs: append-only record of financial and security events
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------
-- private.server_config: hashed shared secret that proves a call came
-- from our Next.js server (see 0004 and docs/PAYMENT_INTEGRATION.md).
-- ---------------------------------------------------------------------
create table private.server_config (
  key text primary key,
  value_hash text not null,
  updated_at timestamptz not null default now()
);
