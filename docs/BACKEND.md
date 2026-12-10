# Learning the tamo backend (Supabase)

This guide walks through how tamo's backend works, in the order things happen when someone uses it. Read one lesson at a time, open the files it points to, and try the exercise. Each lesson takes about 20–40 minutes.

Before you start: finish the setup in the README, so your Supabase project has the tables and sample data, and keep the Supabase dashboard open.

---

## Lesson 1 — What a backend is, and what Supabase does

The **front end** (`public/`) runs in the guest's browser: pages, buttons, colours. It can't keep anything permanently, and it can't be trusted, because anyone can change the code running in their own browser.

The **backend**:

1. **Stores data** permanently (the database).
2. **Decides what's allowed** (only the owner sees the address, an item can only be bought once).
3. **Talks to other services** (later: mobile money).

Many apps write their own server for this. tamo uses **Supabase** instead: it gives us a **Postgres database** on the internet, an **API** to reach it from the browser, and **Auth** for accounts. Our job is to design the tables, write the rules, and write a few database functions.

**Try it:** in Supabase open **Table Editor** and look at `lists`, `gifts` and `contributions`.

**Exercise:** find how much the Lake Kivu fund has raised by looking at the `contributions` rows for its gift.

---

## Lesson 2 — The database: tables and relationships

Open `supabase/schema.sql` and find the `create table` statements:

- `lists`: each registry or wishlist
- `list_private`: the address, kept apart so it's easy to keep secret
- `gifts`: what's on each list
- `contributions`: every gift a guest gives

Tables connect with **foreign keys**: `gifts.list_id references lists(id)`. One list has many gifts, and one gift has many contributions. This is called a **one-to-many** relationship.

`check (...)` rules are enforced by the database itself. For example, `type in ('wedding','birthday')` means no other value can ever be saved, whatever the website sends.

Notice what's *not* stored: how much a fund has raised. It's worked out by adding up the contributions (`tamo_gifts` function). A stored total could disagree with the real gifts, so we calculate it instead.

**Exercise:** in **SQL Editor**, run:

```sql
select g.name, sum(c.amount) as raised, count(*) as givers
from gifts g join contributions c on c.gift_id = g.id
group by g.name order by raised desc;
```

Then change it to show the five biggest single contributions with the giver's name.

---

## Lesson 3 — The big idea: the browser talks to the database

In tamo, `public/js/app.js` creates a Supabase client with the URL and the **anon key** from `config.js`. That key is public, so anyone can copy it. So how is the data safe?

**Row Level Security (RLS).** Every tamo table has RLS switched on. With RLS on, a table is **closed by default**: nobody can read or change any row through the API unless a **policy** allows it.

Look at the policies in `schema.sql`:

```sql
create policy "owners read their lists" on public.lists
  for select to authenticated using (owner_id = (select auth.uid()));
```

This means: logged-in users (`authenticated`) may read a list **only if** it's theirs. `auth.uid()` is the id of whoever is logged in. Guests (`anon`) get no policy at all, so they can't read the tables directly.

**Try it:** open your site, then the browser DevTools console (F12), and run:

```js
await sb.from('contributions').select('*')
```

You'll get an error or an empty list, even though the table has rows. That's RLS working.

**Exercise:** in Supabase → **Authentication → Policies**, find each table's policies and match them to the SQL.

---

## Lesson 4 — Functions: how guests get in safely

If guests can't read the tables, how does the registry page show a list? Through **database functions** that we write and allow guests to call:

| Function | Who | What |
| --- | --- | --- |
| `get_list(slug)` | anyone | the list and its gifts, never the address |
| `give_gift(...)` | anyone | checks everything, then saves the gift |
| `offer_wish(...)` | anyone | saves an offer to grant a wish |
| `create_list(json)` | logged in | saves a list and its gifts together |
| `my_dashboard()` | logged in | stats and recent gifts for your list |
| `thank_contribution(id)` | logged in | marks a gift thanked, only on your list |

They're marked `security definer`, which means they run with the database owner's rights, past RLS. That's powerful, so **each function must check everything itself**. Read `give_gift` slowly and notice that it:

- finds the list and gift, and refuses a gift from another list
- for an item, **ignores the amount the browser sent** and uses the real price
- refuses an item that's already bought (`PT409`), using `for update` to lock the row so two people can't buy it at the same moment
- checks the amount, payment method and phone number

At the bottom of the file, `grant execute … to anon` / `to authenticated` decides who may call which function.

In the browser, `public/js/app.js` calls them like this:

```js
const list = await sb.rpc('get_list', { p_slug: 'keza' });
```

(`rpc` stands for "remote procedure call": run a function on the server.)

**Exercise:** in SQL Editor run `select get_list('keza');` and compare it with what the page shows.

---

## Lesson 5 — Errors and status codes

When a function refuses something, it raises an error with a code:

```sql
raise exception 'Someone has already bought this gift.' using errcode = 'PT409';
```

Supabase turns `PTxyz` into HTTP status `xyz`, so `PT409` becomes 409 Conflict. `backendError()` in `app.js` reads the status, and the page shows the message.

| Code | Meaning in tamo |
| --- | --- |
| 400 | bad input (missing name, amount too small) |
| 401 | not logged in |
| 402 | payment failed |
| 404 | list not found |
| 409 | item already bought |

**Exercise:** try to buy an item that's already gifted by editing the checkout URL's `gift=` number. Watch the request in DevTools → **Network**.

---

## Lesson 6 — Accounts (Supabase Auth)

Sign-up and log-in are in `public/js/login.js`, using `sb.auth.signUp` and `sb.auth.signInWithPassword` (wrapped in `backend` in `app.js`).

Supabase handles the hard parts:

- **Passwords** are stored as hashes (scrambled one way), never as text.
- After log-in, the browser gets a **token (JWT)**: a signed note saying "this is user X". supabase-js sends it with every request.
- In the database, `auth.uid()` reads the user's id from that token. That's how policies and `my_dashboard()` know who is asking.

**Exercise:** sign up a test user, then find it in **Authentication → Users**. Look at the `owner_id` of the list you create and match it to the user's id.

---

## Lesson 7 — Following one gift from tap to database

1. A guest taps **Pay** → `public/js/checkout.js` → `backend.giveGift(...)`
2. → supabase-js sends `POST /rest/v1/rpc/give_gift` to your project
3. → Postgres runs `give_gift`, which checks everything and inserts a row in `contributions`
4. → returns `{ reference, gift: { raised, givers… } }`
5. → `success.html` shows it

**Exercise:** do a gift with DevTools → Network open. Find the `give_gift` request, and look at what was sent and what came back. Then find the new row in Table Editor.

---

## Lesson 8 — Payments (the next big step)

`give_gift` currently pretends every payment works. Real mobile money works in two steps:

1. The site asks a provider (for example Flutterwave, or MTN's MoMo API) to charge a phone number. The guest gets a PIN prompt. We save the contribution as `pending`.
2. When the guest confirms, the provider calls **our** server back. This is called a **webhook**. We check the call is genuine, then mark the contribution `paid` or `failed`.

GitHub Pages can't receive webhooks, and the payment provider's secret key must never be in the browser. So this part goes in a **Supabase Edge Function**: a small piece of server code Supabase runs for you. The `status` column is already there for it. This needs a provider account in a registered business's name.

---

## Lesson 9 — Changing the database safely

`schema.sql` drops and recreates everything, which is great while testing and terrible once real people have data. From now on:

- add a column: `alter table gifts add column colour text;`
- change a function: `create or replace function …`
- save each change as a new file, e.g. `supabase/2027-01-15-gift-colour.sql`, so your repo records what the database looks like

**Exercise:** add a `colour` column to `gifts`, include it in `tamo_gifts`, and show it on the registry page.

---

## Words to know

| Word | Meaning |
| --- | --- |
| API | The way the front end talks to the backend |
| Postgres | The database Supabase gives you |
| Table / row / column | Spreadsheet-like storage: things, and facts about them |
| Foreign key | A column pointing to a row in another table |
| RLS (Row Level Security) | Rules deciding which rows each user may see or change |
| Policy | One RLS rule |
| anon / authenticated | Supabase's roles for visitors and logged-in users |
| RPC / database function | Code that runs inside the database, called from the browser |
| security definer | A function that runs with its owner's rights, so it must check input itself |
| JWT | The signed token proving who is logged in |
| Webhook | Another service calling your server when something happens |
| Edge Function | Server code Supabase runs for you (for secrets and webhooks) |
