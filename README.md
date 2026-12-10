# tamo

Gift lists for weddings and birthdays. A celebrant makes one list and shares a link; guests can **order an item** (delivered to the celebrant's door), **chip in money** to a fund, or **grant a wish**, and pay with MTN MoMo, Airtel Money or card.

- **Front end:** plain HTML, CSS and JavaScript in `public/`
- **Backend:** Node.js + Express in `server/`
- **Database:** SQLite (one file, `data/tamo.db`)

> **New to backends?** Read [docs/BACKEND.md](docs/BACKEND.md) — a guided tour of how this one works, with exercises.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.13 or newer (the current LTS is fine). The database is built into Node, so there is nothing else to install.

```bash
npm install      # download the packages (once)
npm run dev      # start the server; it restarts when you change a file
```

Open http://localhost:3000. The first start creates the database and adds two sample lists:

- Wedding: http://localhost:3000/aline-eric
- Birthday: http://localhost:3000/keza

Demo log-in for the dashboard: **aline@example.com** / **tamo-demo-123** (or **keza@example.com**, same password).

| Command | What it does |
| --- | --- |
| `npm start` | Start the server |
| `npm run dev` | Start and restart on every change |
| `npm test` | Run the automated API tests |
| `npm run reset` | Delete all data and add the samples again |

## What works

- Guests open a list at its own link (`/aline-eric`), filter gifts, buy items, chip in to funds, send money gifts and offer to grant wishes.
- Items can only be bought once; group gifts close when fully funded.
- Celebrants sign up, create a list, share it (link, WhatsApp) and see a dashboard of money raised, gifts and messages, and mark gifts as thanked.
- The home address is never sent to guests. Guests can hide their amount.

**Payments are simulated.** Every payment succeeds, except phone numbers ending in `0000`, which fail so you can see the error. See `server/lib/payments.js` for how real mobile money will plug in.

## API

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/api/lists/:slug` | anyone | A list with its gifts and progress |
| POST | `/api/lists` | logged in | Create a list |
| POST | `/api/lists/:slug/contributions` | anyone | Give a gift (pay) |
| POST | `/api/lists/:slug/wishes/:giftId` | anyone | Offer to grant a wish |
| POST | `/api/auth/signup` · `/login` · `/logout` | anyone | Accounts |
| GET | `/api/auth/me` | anyone | Who is logged in |
| GET | `/api/me/dashboard` | logged in | Stats and recent gifts for my list |
| POST | `/api/me/contributions/:id/thank` | logged in | Mark a gift as thanked |

## Project structure

```
public/              the website (what the browser downloads)
  *.html             one file per page
  css/styles.css     all styles
  js/app.js          shared helpers, including api() for talking to the server
  js/<page>.js       the code for each page
server/
  index.js           starts the server
  app.js             builds the Express app: pages, API routes, errors
  db.js              opens the database
  schema.sql         the database tables
  models.js          every database query
  seed.js            sample data
  routes/            API routes: auth.js, lists.js, me.js
  lib/               auth (passwords, sessions), validation, payments, errors
test/api.test.js     automated tests
docs/BACKEND.md      learning guide
```

## Put it online

GitHub Pages can only host static files, so the backend needs a Node.js host. The repo includes `render.yaml` for [Render](https://render.com):

1. Sign in to Render with GitHub → **New → Blueprint** → pick this repo.
2. Render reads `render.yaml`, installs, and starts the server.

**Important:** on Render's free plan the disk is wiped on every deploy, so the SQLite data resets. That's fine for testing. For real users, either add a Render persistent disk (paid) and set `DATABASE_FILE` to a path on it, or move to PostgreSQL (see the guide).

## Next steps

- [ ] Real payments (MTN MoMo, Airtel Money, card) through a provider, with webhooks
- [ ] Photo uploads for covers and profiles
- [ ] Edit a list after creating it (add, remove, reorder gifts)
- [ ] Withdrawals to mobile money
- [ ] Shop partners and delivery tracking
- [ ] Thank-you notes by SMS or WhatsApp
- [ ] Password reset by email
- [ ] Set the service fee (shown as `[YOUR FEE]`)
