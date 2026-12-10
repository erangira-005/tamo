-- =====================================================================
-- tamo sample data: a wedding (aline-eric) and a birthday (keza),
-- with gifts already given. Run AFTER schema.sql. Optional.
-- The demo lists have no owner, so they appear for guests only.
-- =====================================================================

do $$
declare
  w bigint;  -- wedding list id
  b bigint;  -- birthday list id
  honeymoon bigint; fridge bigint; bedding bigint;
  kivu bigint; tickets bigint;
  guests text[] := array['Alice','Bosco','Claudine','Didier','Esther','Fabrice','Gisèle','Hervé',
                         'Inès','Josiane','Liliane','Moses','Nadia','Olivier','Patrick','Rose','Sandrine','Thierry'];
  i integer;
begin
  delete from public.lists where slug in ('aline-eric', 'keza');

  -- ----- Wedding -----
  insert into public.lists (slug, type, names, event_date, city, note, verified)
  values ('aline-eric', 'wedding', 'Aline & Eric', '2027-03-20', 'Kigali',
          'Your presence is the best gift. If you’d like to give more, here are a few things for our new home together.', true)
  returning id into w;

  insert into public.gifts (list_id, kind, name, icon, tone, goal, featured, position)
    values (w, 'fund', 'Honeymoon fund', 'plane', 'gold', 2000000, true, 0) returning id into honeymoon;
  insert into public.gifts (list_id, kind, name, icon, tone, price, position)
    values (w, 'group', 'Double-door fridge', 'fridge', 'blue', 650000, 1) returning id into fridge;
  insert into public.gifts (list_id, kind, name, icon, tone, price, position) values
    (w, 'item', 'Dinner set, 24 pieces', 'plate', 'pink', 85000, 2),
    (w, 'item', 'Blender', 'blender', 'gold', 60000, 3);
  insert into public.gifts (list_id, kind, name, icon, tone, price, position)
    values (w, 'item', 'Bedding set, king size', 'bed', 'blue', 120000, 4) returning id into bedding;
  insert into public.gifts (list_id, kind, name, icon, tone, detail, position)
    values (w, 'wish', 'Help us plant our first garden', 'leaf', 'green', 'A Saturday morning, some seedlings and good company.', 5);

  -- Honeymoon: 17 guests x 70,000 + Kevin 50,000 = 1,240,000 from 18 guests
  for i in 1..17 loop
    insert into public.contributions (list_id, gift_id, giver_name, amount, method, reference, created_at)
    values (w, honeymoon, guests[i], 70000, 'MTN MoMo', public.tamo_reference(), now() - ((21 - i) || ' days')::interval);
  end loop;
  insert into public.contributions (list_id, gift_id, giver_name, amount, message, method, reference, thanked, created_at)
  values (w, honeymoon, 'Kevin', 50000, 'Enjoy every minute!', 'Airtel Money', public.tamo_reference(), true, now() - interval '2 days');

  -- Fridge: 5 x 50,000 + 42,500 = 292,500 from 6 guests
  foreach i in array array[1, 2, 5, 12, 16] loop
    insert into public.contributions (list_id, gift_id, giver_name, amount, method, reference, created_at)
    values (w, fridge, guests[i], 50000, 'MTN MoMo', public.tamo_reference(), now() - ((16 - i / 2) || ' days')::interval);
  end loop;
  insert into public.contributions (list_id, gift_id, giver_name, amount, message, hide_amount, method, reference, created_at)
  values (w, fridge, 'Jean-Paul', 42500, 'Wishing you a lifetime of full fridges and happy meals together!', true,
          'MTN MoMo', public.tamo_reference(), now() - interval '1 day');

  insert into public.contributions (list_id, gift_id, giver_name, amount, method, reference, delivery, created_at)
  values (w, bedding, 'Grace', 120000, 'Card', public.tamo_reference(), 'delivered', now() - interval '8 days');

  -- ----- Birthday -----
  insert into public.lists (slug, type, names, headline, event_date, city, note)
  values ('keza', 'birthday', 'Keza', 'Keza turns 25!', '2027-01-14', 'Kigali',
          'A few things I’d love this year. Thank you for celebrating with me!')
  returning id into b;

  insert into public.gifts (list_id, kind, name, icon, tone, price, position)
    values (b, 'item', 'Wireless headphones', 'headphones', 'blue', 120000, 0);
  insert into public.gifts (list_id, kind, name, icon, tone, goal, position)
    values (b, 'fund', 'Weekend trip to Lake Kivu', 'lake', 'green', 300000, 1) returning id into kivu;
  insert into public.gifts (list_id, kind, name, icon, tone, price, position)
    values (b, 'item', 'A good cookbook', 'book', 'pink', 25000, 2);
  insert into public.gifts (list_id, kind, name, icon, tone, detail, position)
    values (b, 'wish', 'A handwritten letter from you', 'letter', 'gold', 'Wish · free', 3);
  insert into public.gifts (list_id, kind, name, icon, tone, price, position)
    values (b, 'item', 'Two concert tickets', 'ticket', 'pink', 40000, 4) returning id into tickets;

  -- Lake Kivu: 8 x 12,000 + 18,000 = 114,000 from 9 friends
  for i in 7..14 loop
    insert into public.contributions (list_id, gift_id, giver_name, amount, method, reference, created_at)
    values (b, kivu, guests[i], 12000, 'MTN MoMo', public.tamo_reference(), now() - ((15 - i) || ' days')::interval);
  end loop;
  insert into public.contributions (list_id, gift_id, giver_name, amount, method, reference, created_at)
  values (b, kivu, 'Ange', 18000, 'MTN MoMo', public.tamo_reference(), now() - interval '1 day');
  insert into public.contributions (list_id, gift_id, giver_name, amount, method, reference, delivery, created_at)
  values (b, tickets, 'Ange', 40000, 'MTN MoMo', public.tamo_reference(), 'on_its_way', now() - interval '3 days');
end $$;
