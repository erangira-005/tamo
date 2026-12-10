# Learning the tamo backend

This guide walks through the backend in the order things happen when someone uses tamo. Read one lesson at a time, open the files it points to, and try the exercise. Each lesson takes about 20–40 minutes.

Before you start: run `npm install` and `npm run dev`, and keep http://localhost:3000 open.

---

## Lesson 1 — What a backend is

The **front end** (`public/`) is what runs in the guest's browser: the pages, buttons and colours. It can't keep anything permanently and it can't be trusted, because anyone can change the code running in their own browser.

The **backend** (`server/`) runs on a computer you control. It:

1. **Stores data** permanently (the database).
2. **Decides what's allowed** (only the owner sees the address, an item can only be bought once).
3. **Talks to other services** (later: mobile money providers).

They talk through an **API**: the browser sends a **request** to a web address and the server sends back a **response**, usually as JSON (text that looks like a JavaScript object).

**Try it:** open http://localhost:3000/api/lists/aline-eric in your browser. That's the raw data the registry page turns into a nice layout.

**Exercise:** open http://localhost:3000/api/lists/keza and find how much the Lake Kivu fund has raised.

---

## Lesson 2 — Requests, routes and HTTP

Every request has a **method** and a **path**:

- `GET /api/lists/aline-eric`: *give me* this list
- `POST /api/lists/aline-eric/contributions`: *here is* a new gift

A **route** is the code that runs for one method + path. Open `server/routes/lists.js` and find:

```js
router.get('/:slug', (req, res) => { ... })
```

`:slug` is a placeholder, so `/aline-eric` and `/keza` both match; the value arrives in `req.params.slug`. `req` is the incoming request; `res` is how you reply (`res.json(...)`).

Every response has a **status code**:

| Code | Meaning | Where tamo uses it |
| --- | --- | --- |
| 200 | OK | reading a list |
| 201 | Created | a new list or gift |
| 400 | Bad request | missing name, amount too small |
| 401 | Not logged in | dashboard without an account |
| 402 | Payment failed | the simulated failure |
| 404 | Not found | wrong list link |
| 409 | Conflict | item already bought |
| 500 | Server error | a bug on our side |

Now open `server/app.js`. It plugs the route files in (`app.use('/api/lists', …)`), serves the pages from `public/`, and has the **error handler** at the bottom that turns any thrown error into a JSON message.

**Exercise:** add a route `GET /api/hello` in `app.js` that returns `{ "message": "Muraho!" }`. Restart (or let `npm run dev` restart) and open it in the browser.

---

## Lesson 3 — The database

Open `server/schema.sql`. There are five **tables**:

- `users`: celebrants with accounts
- `sessions`: who is logged in
- `lists`: each registry or wishlist
- `gifts`: what's on each list
- `contributions`: every gift a guest gives

Tables connect with **foreign keys**: `gifts.list_id` points to `lists.id`. One list has many gifts, and one gift has many contributions. This is called a **one-to-many** relationship.

Notice what's *not* stored: how much a fund has raised. That's worked out by adding up its contributions (`giftsWithProgress` in `server/models.js`). Storing a number you can calculate means two copies that can disagree, so we calculate it instead.

**SQL** is the language for asking the database things:

```sql
SELECT name, price FROM gifts WHERE list_id = 1;
SELECT gift_id, SUM(amount) FROM contributions GROUP BY gift_id;
```

**Try it:** install the free "SQLite Viewer" extension in VS Code (or [DB Browser for SQLite](https://sqlitebrowser.org)) and open `data/tamo.db`. Look at each table.

**Exercise:** write a query that finds the five biggest contributions with the giver's name. (Hint: `ORDER BY amount DESC LIMIT 5`.)

---

## Lesson 4 — Models: keeping SQL in one place

Routes never write SQL. They call functions in `server/models.js`, such as `getPublicList`, `createList` and `getDashboard`. That keeps each route short and puts every database question in one file.

Three things to notice in `models.js`:

1. **`?` placeholders.** `db.prepare('SELECT * FROM lists WHERE slug = ?').get(slug)` fills in `slug` *safely*. Never build SQL by gluing strings together with user input; that's how **SQL injection** attacks happen.
2. **Transactions.** `createList` saves the list and all its gifts inside `db.transaction(...)`. If anything fails halfway, nothing is saved. You never get half a list.
3. **Hiding private data.** `getPublicList` picks exactly which fields guests get. The address isn't one of them.

**Exercise:** add a `guests` field to `getPublicList` that counts how many different people have given to the list. Check it at `/api/lists/aline-eric`.

---

## Lesson 5 — Never trust input

Anyone can send anything to an API, not only through your nice forms. So the server checks everything again, even if the browser already did. Open `server/lib/validate.js` (the checking helpers), then the contributions route in `server/routes/lists.js`, and look for:

- the amount is checked with `v.money(...)` (whole number, at least 500 RWF)
- for an **item**, the browser's amount is ignored and the real price from the database is used, so nobody can buy a 60,000 RWF blender for 1 RWF
- an item already bought returns **409**
- the payment method must be one of three

**Exercise:** guests can currently write very long names. Change the limit for `Your name` to 50 characters, then run `npm test` to check that nothing broke.

---

## Lesson 6 — Accounts, passwords and sessions

Open `server/lib/auth.js` and `server/routes/auth.js`.

**Passwords** are never stored. We store a **hash**: the result of a one-way function (`scrypt`) mixed with a random **salt**. On log-in we hash what was typed and compare. If the database leaks, the passwords don't.

**Sessions:** after log-in the server makes a long random **token**, saves it in `sessions`, and sends it as a **cookie**. The browser sends the cookie back with every request, and the `loadUser` middleware looks it up and sets `req.user`.

The cookie is:

- `httpOnly`: page JavaScript can't read it, so injected scripts can't steal it
- `sameSite: lax`: other websites can't make your browser send it with their requests
- `secure` in production: only sent over HTTPS

**Middleware** is code that runs before a route. `requireUser` stops the request with 401 if nobody is logged in. See how `routes/me.js` applies it to every route in the file with one line.

Also notice that log-in says "Wrong email or password" in both cases, so the form can't be used to find out who has an account.

**Exercise:** add `GET /api/me/lists` that returns all of the logged-in user's lists (slug and names only). Use `requireUser`.

---

## Lesson 7 — How the front end calls the API

Open `public/js/app.js` and find `api()`. It wraps the browser's `fetch`:

```js
const { list } = await api('/lists/aline-eric');
await api('/lists/aline-eric/contributions', { method: 'POST', body: { ... } });
```

If the server answers with an error, `api()` throws an error with the server's message, so pages can show it (look at `catch (err)` in `public/js/checkout.js`).

Follow one full journey: a guest taps **Pay** → `checkout.js` → `POST /api/lists/:slug/contributions` → route checks input → `payments.charge()` → `models.addContribution()` → response with the reference → `success.html` shows it.

**Exercise:** open your browser's DevTools (F12) → **Network** tab, then give a gift. Find the request, and look at what was sent and what came back.

---

## Lesson 8 — Tests

Open `test/api.test.js` and run `npm test`. Each test starts the app with a fresh **in-memory** database, sends real requests and checks the answers with `assert`. Tests let you change code without fear: if something breaks, a test goes red.

**Exercise:** write a test that `GET /api/health` returns `{ ok: true }`.

---

## Lesson 9 — Payments (the next big step)

`server/lib/payments.js` is a stand-in. Real mobile money works in two steps:

1. Our server asks a provider (for example Flutterwave, or MTN's MoMo API) to charge a phone number. The guest gets a PIN prompt. We save the contribution as `pending`.
2. When the guest confirms, the provider calls *our* server back at a URL we give it. This is called a **webhook**. We check that the call really comes from the provider, then mark the contribution `paid` (or `failed`).

The `status` column is already there for this. When you're ready, the work is to sign up with a provider (it needs a registered business), add a webhook route, and replace `charge()`.

---

## Lesson 10 — Going live

`render.yaml` tells [Render](https://render.com) how to run the app. **Environment variables** (`PORT`, `NODE_ENV`, `DATABASE_FILE`) change settings without changing code. See `.env.example`.

SQLite is a single file, which is perfect for learning and small sites. Hosts with temporary disks wipe that file on redeploy, so for real users you'd either attach a persistent disk or move to **PostgreSQL**. Because every query lives in `models.js`, that move touches one file plus `db.js`.

---

## Words to know

| Word | Meaning |
| --- | --- |
| API | The set of URLs the front end uses to talk to the backend |
| Endpoint / route | One URL + method, e.g. `POST /api/lists` |
| JSON | Text format for data: `{ "name": "Keza" }` |
| Status code | Number saying how a request went (200, 404…) |
| Middleware | Code that runs before routes (logging in, reading JSON) |
| Schema | The design of the database tables |
| Foreign key | A column pointing to a row in another table |
| Transaction | Several database changes that succeed or fail together |
| Hash | One-way scramble of a password |
| Session / cookie | How the server remembers you're logged in |
| Validation | Checking input before using it |
| Webhook | Another service calling your server when something happens |
| Environment variable | A setting given to the server from outside the code |
