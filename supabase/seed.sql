-- =====================================================================
-- DEMONSTRATION DATA — fictional people, fictional campaigns.
--
-- * Every campaign here has is_demo = true and shows a "Demo" badge.
-- * Every contribution/transaction uses the MOCK provider and is_demo = true.
--   No real money is involved and these never mix with real totals
--   (the admin dashboard reports demo volume separately).
-- * Demo organizer accounts have NO password, so nobody can sign in as them.
--
-- Safe to run more than once: it does nothing if the demo data exists.
-- Run as the database owner (Supabase SQL editor or `supabase db reset`).
-- =====================================================================

do $seed$
declare
  v_wedding_owner uuid := '0d1e4c4a-0000-4000-8000-000000000001';
  v_keza uuid := '0d1e4c4a-0000-4000-8000-000000000002';
  v_jp uuid := '0d1e4c4a-0000-4000-8000-000000000003';
  v_divine uuid := '0d1e4c4a-0000-4000-8000-000000000004';
  v_wedding uuid; v_birthday uuid; v_university uuid; v_house uuid;
  v_venue uuid; v_catering uuid; v_transport uuid; v_decor uuid; v_photo uuid; v_other uuid;
  v_earbuds uuid; v_laptop uuid; v_nyungwe uuid; v_experience uuid;
  v_fridge uuid; v_tv uuid; v_sofa uuid; v_bed uuid;
begin
  if exists (select 1 from public.campaigns where slug = 'aline-and-eric-wedding') then
    raise notice 'Demo data already present — skipping.';
    return;
  end if;

  -- Fictional organizers (no password = cannot log in)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values
    (v_wedding_owner, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'aline.eric@demo.tamo.invalid', '', now(), '{"provider":"email","providers":["email"]}',
     '{"full_name":"Aline Uwase & Eric Mugisha"}', now() - interval '40 days', now(), '', '', '', ''),
    (v_keza, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'keza@demo.tamo.invalid', '', now(), '{"provider":"email","providers":["email"]}',
     '{"full_name":"Keza Ingabire"}', now() - interval '30 days', now(), '', '', '', ''),
    (v_jp, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'jeanpaul@demo.tamo.invalid', '', now(), '{"provider":"email","providers":["email"]}',
     '{"full_name":"Jean-Paul Habimana"}', now() - interval '60 days', now(), '', '', '', ''),
    (v_divine, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'divine.patrick@demo.tamo.invalid', '', now(), '{"provider":"email","providers":["email"]}',
     '{"full_name":"Divine & Patrick Niyonzima"}', now() - interval '20 days', now(), '', '', '', '');
  -- (profiles are created by the on_auth_user_created trigger)

  -- 1. Wedding (event, RWF 20,000,000 split into 6 categories)
  insert into public.campaigns (owner_id, title, slug, description, campaign_type, event_category, target_amount,
    cover_image_url, visibility, status, event_date, location, is_demo, thank_you_message, published_at, created_at)
  values (v_wedding_owner, 'Aline & Eric''s Wedding', 'aline-and-eric-wedding',
    'We are getting married! After six years of friendship and love, we are celebrating with the people who shaped us. '
    || 'Your support towards the venue, food and the little details will help us start this new chapter surrounded by family. Murakoze cyane!',
    'event', 'wedding', 20000000, '/images/impano/scenes/wedding.jpg', 'public', 'active',
    (current_date + 45), 'Kigali Serena Hotel, Kigali', true,
    'Thank you for being part of our story. We cannot wait to celebrate with you!', now() - interval '35 days', now() - interval '36 days')
  returning id into v_wedding;

  insert into public.campaign_items (campaign_id, title, description, item_type, target_amount, display_order) values
    (v_wedding, 'Wedding venue', 'Reception hall for 400 guests', 'expense_category', 10000000, 1),
    (v_wedding, 'Catering', 'Dinner and drinks for our guests', 'expense_category', 3000000, 2),
    (v_wedding, 'Transportation', 'Buses for family travelling from Huye and Musanze', 'expense_category', 2000000, 3),
    (v_wedding, 'Decoration', 'Flowers, lighting and imigongo-inspired décor', 'expense_category', 2000000, 4),
    (v_wedding, 'Photography', 'Photographer and video for the day', 'expense_category', 1500000, 5),
    (v_wedding, 'Other expenses', 'Everything else that makes the day happen', 'expense_category', 1500000, 6);
  select id into v_venue from public.campaign_items where campaign_id = v_wedding and display_order = 1;
  select id into v_catering from public.campaign_items where campaign_id = v_wedding and display_order = 2;
  select id into v_transport from public.campaign_items where campaign_id = v_wedding and display_order = 3;
  select id into v_decor from public.campaign_items where campaign_id = v_wedding and display_order = 4;
  select id into v_photo from public.campaign_items where campaign_id = v_wedding and display_order = 5;
  select id into v_other from public.campaign_items where campaign_id = v_wedding and display_order = 6;

  -- 2. Birthday wishlist
  insert into public.campaigns (owner_id, title, slug, description, campaign_type, event_category, target_amount,
    cover_image_url, visibility, status, event_date, is_demo, thank_you_message, published_at, created_at)
  values (v_keza, 'Keza''s 25th Birthday Wishlist', 'keza-25th-birthday',
    'Quarter of a century! Instead of surprise gifts, here are a few things I would truly love this year. Chip in any amount — every bit counts.',
    'wishlist', 'birthday', 1980000, '/images/impano/scenes/birthday.jpg', 'public', 'active',
    (current_date + 18), true, 'You made my 25th unforgettable. Thank you!', now() - interval '25 days', now() - interval '26 days')
  returning id into v_birthday;

  insert into public.campaign_items (campaign_id, title, description, item_type, target_amount, display_order, external_product_url) values
    (v_birthday, 'Wireless earbuds', 'For long walks and morning runs', 'wishlist_item', 180000, 1, null),
    (v_birthday, 'Laptop', 'A lightweight laptop for my design work', 'wishlist_item', 950000, 2, null),
    (v_birthday, 'Nyungwe Forest trip', 'Canopy walk and two nights in Nyungwe with my sister', 'wishlist_item', 600000, 3, null),
    (v_birthday, 'Birthday experience', 'Dinner and a pottery class with friends', 'wishlist_item', 250000, 4, null);
  select id into v_earbuds from public.campaign_items where campaign_id = v_birthday and display_order = 1;
  select id into v_laptop from public.campaign_items where campaign_id = v_birthday and display_order = 2;
  select id into v_nyungwe from public.campaign_items where campaign_id = v_birthday and display_order = 3;
  select id into v_experience from public.campaign_items where campaign_id = v_birthday and display_order = 4;

  -- 3. University education goal
  insert into public.campaigns (owner_id, title, slug, description, campaign_type, event_category, target_amount,
    cover_image_url, visibility, status, deadline, is_demo, thank_you_message, published_at, created_at)
  values (v_jp, 'Help Jean-Paul finish his engineering degree', 'jean-paul-engineering-degree',
    'I am in my final year of Civil Engineering. A family emergency used my tuition savings, and I need RWF 3,500,000 '
    || 'to cover the last two semesters and my final project materials. Every contribution brings me closer to graduation.',
    'personal_goal', 'education', 3500000, '/images/impano/scenes/graduation.jpg', 'public', 'active',
    now() + interval '75 days', true, 'Your support keeps my dream alive. I will make you proud.', now() - interval '50 days', now() - interval '52 days')
  returning id into v_university;

  -- 4. Housewarming wishlist
  insert into public.campaigns (owner_id, title, slug, description, campaign_type, event_category, target_amount,
    cover_image_url, visibility, status, event_date, location, is_demo, thank_you_message, published_at, created_at)
  values (v_divine, 'Divine & Patrick''s Housewarming', 'divine-patrick-housewarming',
    'We finally have our own home in Kicukiro! Help us fill it with the essentials. Join us for brochettes on the day.',
    'wishlist', 'housewarming', 3400000, '/images/impano/scenes/moving.jpg', 'public', 'active',
    (current_date + 12), 'Kicukiro, Kigali', true, 'Our home is warmer because of you. Murakoze!', now() - interval '15 days', now() - interval '16 days')
  returning id into v_house;

  insert into public.campaign_items (campaign_id, title, description, item_type, target_amount, display_order) values
    (v_house, 'Refrigerator', 'Double-door fridge for the family', 'wishlist_item', 850000, 1),
    (v_house, 'Television', '50-inch smart TV for the living room', 'wishlist_item', 650000, 2),
    (v_house, 'Pair of armchairs', 'Two reading chairs for the living room', 'wishlist_item', 1200000, 3),
    (v_house, 'Bedding set', 'Queen bedding, pillows and a warm duvet', 'wishlist_item', 700000, 4);
  select id into v_fridge from public.campaign_items where campaign_id = v_house and display_order = 1;
  select id into v_tv from public.campaign_items where campaign_id = v_house and display_order = 2;
  select id into v_sofa from public.campaign_items where campaign_id = v_house and display_order = 3;
  select id into v_bed from public.campaign_items where campaign_id = v_house and display_order = 4;

  -- Demo contributions. Each row = (campaign, item, name, amount, message, anonymous, status, days ago)
  create temporary table demo_contrib (
    campaign_id uuid, item_id uuid, name text, amount bigint, message text,
    anon boolean, status text, days_ago numeric, method text
  ) on commit drop;

  insert into demo_contrib values
    -- Wedding: 8,450,000 confirmed
    (v_wedding, v_venue, 'Claudine Mukamana', 2000000, 'From your Auntie with all my love.', false, 'successful', 30, 'mtn_momo'),
    (v_wedding, v_venue, 'Uwimana family', 1500000, 'Imana ibahe umugisha!', false, 'successful', 26, 'card'),
    (v_wedding, v_catering, 'Olivier Nshuti', 500000, 'The food better be good 😄', false, 'successful', 22, 'airtel_money'),
    (v_wedding, null, 'Anonymous friend', 1000000, null, true, 'successful', 20, 'mtn_momo'),
    (v_wedding, v_transport, 'Grace Ishimwe', 250000, 'See you in Kigali!', false, 'successful', 17, 'mtn_momo'),
    (v_wedding, v_decor, 'Sandrine Umutoni', 400000, 'For beautiful flowers.', false, 'successful', 15, 'mtn_momo'),
    (v_wedding, v_photo, 'Emmanuel Kayitare', 1500000, 'Every moment deserves to be remembered.', false, 'successful', 12, 'card'),
    (v_wedding, null, 'Kwizera Team, BK', 800000, 'Congratulations from your colleagues!', false, 'successful', 8, 'card'),
    (v_wedding, v_catering, 'Diane Mutesi', 300000, null, false, 'successful', 5, 'airtel_money'),
    (v_wedding, v_other, 'Patrick Gasana', 200000, 'Congrats bro!', false, 'successful', 2, 'mtn_momo'),
    (v_wedding, v_venue, 'Fabrice Mugabo', 100000, null, false, 'failed', 3, 'mtn_momo'),
    (v_wedding, null, 'Yvette Ingabire', 50000, 'Waiting for confirmation', false, 'pending', 0.02, 'airtel_money'),
    -- Birthday: earbuds fully funded (180,000), others partial. 655,000 confirmed
    (v_birthday, v_earbuds, 'Ange Uwera', 100000, 'Happy 25th, Keza!', false, 'successful', 20, 'mtn_momo'),
    (v_birthday, v_earbuds, 'Moses Rwema', 80000, 'Enjoy the music 🎧', false, 'successful', 18, 'mtn_momo'),
    (v_birthday, v_laptop, 'Mum & Dad', 250000, 'We are so proud of you.', false, 'successful', 15, 'card'),
    (v_birthday, v_laptop, 'Anonymous', 50000, null, true, 'successful', 10, 'airtel_money'),
    (v_birthday, v_nyungwe, 'Your sister Mireille', 150000, 'Canopy walk, here we come!', false, 'successful', 7, 'mtn_momo'),
    (v_birthday, v_experience, 'Lisa Kamikazi', 25000, 'Pottery queen!', false, 'successful', 3, 'mtn_momo'),
    -- University: 1,240,000 confirmed
    (v_university, null, 'Rev. Jean Bosco Nkurunziza', 300000, 'Keep going, son.', false, 'successful', 45, 'mtn_momo'),
    (v_university, null, 'Alumni Class of 2019', 500000, 'Finish strong!', false, 'successful', 32, 'card'),
    (v_university, null, 'Anonymous', 200000, null, true, 'successful', 21, 'mtn_momo'),
    (v_university, null, 'Esther Mukeshimana', 140000, 'For your final project.', false, 'successful', 9, 'airtel_money'),
    (v_university, null, 'Innocent Habineza', 100000, null, false, 'successful', 4, 'mtn_momo'),
    -- Housewarming: fridge funded (850,000), 1,370,000 confirmed in total
    (v_house, v_fridge, 'Neighbours of KK 15 Ave', 500000, 'Welcome to the neighbourhood!', false, 'successful', 12, 'mtn_momo'),
    (v_house, v_fridge, 'Brenda Uwase', 350000, 'Cold drinks on me 🥤', false, 'successful', 10, 'card'),
    (v_house, v_tv, 'Theo Mugisha', 200000, null, false, 'successful', 6, 'mtn_momo'),
    (v_house, v_sofa, 'Anonymous', 300000, 'Enjoy the new home', true, 'successful', 4, 'airtel_money'),
    (v_house, v_bed, 'Chantal Nyirahabimana', 20000, null, false, 'successful', 1, 'mtn_momo');

  -- Create a contribution + transaction for each demo row.
  with ins as (
    insert into public.contributions (campaign_id, campaign_item_id, contributor_name, amount, currency, message,
                                      is_anonymous, status, is_demo, created_at, confirmed_at)
    select campaign_id, item_id, name, amount, 'RWF', message, anon, status, true,
           now() - make_interval(secs => (days_ago * 86400)::double precision),
           case when status = 'successful' then now() - make_interval(secs => (days_ago * 86400)::double precision) + interval '40 seconds' end
    from demo_contrib
    returning id, amount, status, created_at, confirmed_at
  )
  insert into public.transactions (contribution_id, provider_name, provider_reference, payment_method, amount, currency,
                                   status, idempotency_key, is_demo, failure_reason, created_at, confirmed_at)
  select ins.id, 'mock', 'TM-DEMO' || upper(substr(md5(ins.id::text), 1, 9)),
         (select method from demo_contrib d where d.amount = ins.amount limit 1),
         ins.amount, 'RWF', ins.status, 'demo-seed-' || ins.id::text, true,
         case when ins.status = 'failed' then 'Demo: customer did not approve the prompt' end,
         ins.created_at, ins.confirmed_at
  from ins;

  -- Product pictures (3D renders by Elvis, made for Impano)
  update public.campaign_items set image_url = '/images/impano/products/' || case title
      when 'Wireless earbuds' then 'headphones.jpg' when 'Laptop' then 'laptop.jpg'
      when 'Refrigerator' then 'fridge.jpg' when 'Television' then 'tv.jpg'
      when 'Pair of armchairs' then 'armchair.jpg' when 'Bedding set' then 'linen.jpg' when 'Birthday experience' then 'dinner.jpg' end
  where title in ('Wireless earbuds', 'Laptop', 'Refrigerator', 'Television', 'Pair of armchairs', 'Bedding set', 'Birthday experience');
  update public.campaign_items set image_url = '/images/impano/scenes/' || case title
      when 'Nyungwe Forest trip' then 'journey.jpg' end
  where title in ('Nyungwe Forest trip');

  -- Mark fully funded wishlist items
  update public.campaign_items i set status = 'funded'
  where i.item_type = 'wishlist_item'
    and i.target_amount <= (select coalesce(sum(amount), 0) from public.contributions k
                            where k.campaign_item_id = i.id and k.status = 'successful');
end;
$seed$;
