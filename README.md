# tamo

Gift lists for weddings and birthdays. A celebrant makes one list and shares a link; guests can **order an item** (delivered to the celebrant's door), **chip in money** to a fund, or **grant a wish**, and pay with MTN MoMo, Airtel Money or card.

- **Website:** plain HTML, CSS and JavaScript in `public/`, hosted free on **GitHub Pages**
- **Backend:** **Supabase** — a Postgres database, its security rules and functions (`supabase/schema.sql`), and Supabase Auth for accounts

> **New to backends?** Read [docs/BACKEND.md](docs/BACKEND.md), a guided tour of how this one works, with exercises.

## Set it up (about 15 minutes, once)

### 1. Create the database in Supabase

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**. Pick a name (`tamo`), a strong database password (save it somewhere), and the region closest to your users.
2. When it's ready, open **SQL Editor** → **New query**. Paste everything from [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. You should see "Success".
3. Optional, for sample lists: new query, paste [`supabase/seed.sql`](supabase/seed.sql), **Run**. This adds the example wedding (`aline-eric`) and birthday (`keza`).

### 2. Connect the website to it

1. In Supabase, open **Project Settings → API Keys** (or the **Connect** button). Copy the **Project URL** and the **anon / publishable** key.
2. Put them in [`public/js/config.js`](public/js/config.js) and commit.

The anon/publishable key is meant to be public; the database rules decide what it can do. **Never** put the `service_role` / secret key in this repo.

### 3. Set up log-in emails

In Supabase → **Authentication**:

- **URL Configuration → Site URL:** `https://erangira-005.github.io/tamo/`. Add the same under **Redirect URLs**, plus `http://localhost:8000/**` for testing on your computer.
- By default Supabase asks new users to confirm their email. That's good for real users. While testing, you can turn it off in **Sign In / Providers → Email → Confirm email**.

Supabase's built-in email service only sends a few emails per hour. Before launch, connect your own email sender under **Authentication → Emails → SMTP Settings**.

### 4. Publish on GitHub Pages

1. In GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `main`. The workflow in `.github/workflows/pages.yml` publishes `public/`.
3. Your site: **https://erangira-005.github.io/tamo/**. Under the repo's **Actions** tab you can watch each deploy.

## Run it on your computer

Any static file server works, for example:

```bash
python3 -m http.server 8000 --directory public
```

Then open http://localhost:8000. (Or use the VS Code "Live Server" extension on the `public` folder.)

## What works

- Guests open a list (`registry.html?list=aline-eric`), filter gifts, buy items, chip in to funds, send money gifts and offer to grant wishes. Typing `…/tamo/aline-eric` also works on GitHub Pages: `404.html` forwards it to the list.
- Items can only be bought once, at their real price; group gifts close when fully funded.
- Celebrants sign up, create a list, share it (link, WhatsApp) and see a dashboard of money raised, gifts and messages, and mark gifts as thanked.
- The home address is never sent to guests. Guests can hide their amount.

**Payments are simulated.** Every payment succeeds, except phone numbers ending in `0000`, which fail so you can see the error. Real mobile money needs a payment provider and a Supabase Edge Function (see the guide, lesson 8).

## How the pieces fit

```
Browser (GitHub Pages)                         Supabase
public/*.html + js/*.js   ── supabase-js ──>   Auth (accounts, log-in)
                                               Database functions:
                                                 get_list, give_gift, offer_wish        (anyone)
                                                 create_list, my_dashboard,
                                                 thank_contribution                     (logged in)
                                               Tables with Row Level Security:
                                                 lists, list_private, gifts, contributions
```

## Project structure

```
public/                    the website
  *.html                   one file per page (404.html forwards pretty list links)
  css/styles.css           all styles
  js/config.js             your Supabase URL and public key
  js/app.js                shared helpers, including `backend` for talking to Supabase
  js/<page>.js             the code for each page
  js/vendor/supabase.js    the Supabase browser library (v2.120.0, MIT licence)
supabase/
  schema.sql               tables, security rules and functions — run in SQL Editor
  seed.sql                 sample lists (optional)
.github/workflows/pages.yml  publishes public/ to GitHub Pages
docs/BACKEND.md            learning guide
```

## Changing the database later

`schema.sql` starts by **dropping** tamo's tables, so running it again **wipes the data**. That's fine while testing. Once real people use tamo, make changes with small `alter table …` / `create or replace function …` queries instead, and keep a copy of each in `supabase/` so the repo matches the database.

## Free plan notes

Supabase's free plan pauses a project after a week without activity (you get an email first, and opening the dashboard wakes it). Paid plans never pause. Check [supabase.com/pricing](https://supabase.com/pricing) for current limits.

## Next steps

- [ ] Real payments (MTN MoMo, Airtel Money, card) via a provider + Supabase Edge Function webhook
- [ ] Photo uploads with Supabase Storage (covers, profile photos)
- [ ] Edit a list after creating it
- [ ] Withdrawals to mobile money
- [ ] Shop partners and delivery tracking
- [ ] Thank-you notes by SMS or WhatsApp
- [ ] Password reset page
- [ ] Set the service fee (shown as `[YOUR FEE]`)
