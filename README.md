# Impano

**Gifts they'll actually love, from everyone who loves them.** *(Impano is Kinyarwanda for "gift".)*

Impano lets people in Rwanda make one list for a wedding, birthday, new home or personal goal, and share it on WhatsApp. Guests open the link, choose a gift or a part of the budget, and give without creating an account. Every confirmed contribution is recorded, and the organizer gets a tidy list of who to thank.

Built by Emmanuel (product & engineering) and Elvis (design: the Young Serif / wine-and-blush look and the 3D product and scene images in `public/images/impano`). This app started as "Tamo"; the repository name is unchanged.

## Payment modes

Set with `NEXT_PUBLIC_PAYMENTS_MODE`:

| Mode | What happens | Use it for |
| --- | --- | --- |
| `demo` | A mock provider simulates payments. Example lists are shown. No real money. | Development and demos |
| `direct` | **Beta.** Guests send MoMo/Airtel Money straight to the organizer's own number, then the organizer confirms each payment in the dashboard. Impano never touches the money. Example lists are hidden and can't receive money. | The beta launch |
| `live` | A licensed payment partner collects payments. **Not built yet.** | Phase 2 |

See [docs/PAYMENT_INTEGRATION.md](docs/PAYMENT_INTEGRATION.md).

## Tech stack

| Part | Tool |
| --- | --- |
| Web app | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4, shadcn-style components (Radix primitives), Lucide icons |
| Database | PostgreSQL on Supabase, with Row Level Security |
| Accounts | Supabase Auth |
| Images | Supabase Storage |
| Hosting | Vercel (app) + Supabase (database) |
| Tests | Vitest (+ PGlite for real database tests), Playwright |

## Quick start (run it on your computer)

You need **Node.js 22 or newer** and a Supabase project.

```bash
git clone https://github.com/erangira-005/tamo.git
cd tamo
git checkout nextjs-rebuild
npm install
cp .env.example .env.local      # then fill it in, see below
npm run dev
```

Open http://localhost:3000.

### Fill in `.env.local`

1. **Supabase URL and key:** Supabase → *Project Settings → API Keys*. Copy the Project URL and the **publishable** key. Never use the secret/service-role key in this app.
2. **`PAYMENTS_SERVER_SECRET`:** run `openssl rand -hex 32` and paste the result. Then, in the Supabase **SQL Editor**, run this once with the same value:
   ```sql
   select private.set_payments_server_secret('paste-the-same-value-here');
   ```
3. **`MOCK_WEBHOOK_SECRET`:** run `openssl rand -hex 24` and paste the result.

## Set up Supabase (once)

Your `tamo` project already has everything applied. For a **new** project:

1. Install the CLI (`npm i -g supabase`), then run `supabase link --project-ref <your-ref>`.
2. Run `supabase db push` to apply everything in `supabase/migrations/`.
3. Optional: load the demo campaigns by pasting `supabase/seed.sql` into the SQL Editor and clicking Run.
4. Under **Authentication → URL Configuration**:
   - set the **Site URL** to your app URL (e.g. `https://tamo.vercel.app`)
   - add these **Redirect URLs**: `http://localhost:3000/**` and `https://<your-domain>/**`
5. Under **Authentication → Email**, for testing you can turn off *Confirm email*. Turn it back on before launch, and connect your own SMTP sender (Supabase's built-in one only sends a few emails per hour).
6. **Make yourself an admin.** Admins can't be created from the app, on purpose. In the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

## Deploy to Vercel

1. Sign in at [vercel.com](https://vercel.com) with GitHub, then click **Add New → Project** and import `erangira-005/tamo`.
2. Choose the `nextjs-rebuild` branch, or merge it into `main` first.
3. Add the same environment variables as `.env.local`, with `NEXT_PUBLIC_SITE_URL` set to your Vercel URL.
4. Click **Deploy**, then add the Vercel URL to Supabase's Site URL and Redirect URLs.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app locally |
| `npm test` | Unit tests and database security tests (no internet needed) |
| `npm run test:e2e` | Browser tests (needs the app running with Supabase configured) |
| `npm run typecheck` | Check TypeScript |
| `npm run lint` | Check code style and common mistakes |
| `npm run build` | Production build |
| `npm run check` | All of the above except e2e |

## Try the main journey (demo mode)

1. Open **Explore** and pick a demo campaign. These are fictional people and are labelled "Demo".
2. Click **Contribute now**, go through checkout, and choose **Success**, **Pending** or **Failure** on the review step.
3. Register your own account, then create a campaign with **Create a campaign** and publish it.
4. Open your campaign link in a private window and contribute.
5. Back in your **Dashboard**, the total, the contributions list and the notifications update.

## Documentation

- [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md): how the app is organised and how the pieces fit together (start here)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the major decisions and why they were made
- [docs/DATABASE.md](docs/DATABASE.md): tables, relationships and security rules
- [docs/PAYMENT_INTEGRATION.md](docs/PAYMENT_INTEGRATION.md): the payment workflow, the demo provider, and how to add a real one
- [docs/SECURITY_CHECKLIST.md](docs/SECURITY_CHECKLIST.md): what's done and what's still open
- [docs/TESTING.md](docs/TESTING.md): automated tests and the manual testing checklist

## Known limitations

- **No payment partner yet.** The beta uses direct payments; in-app payments are phase 2 (see PAYMENT_INTEGRATION.md).
- **Organizer pages still say "campaign"** in places where guest pages say "list".
- **Kinyarwanda and French** aren't available yet. The preference is saved in the profile, but the interface is English only.
- **Email notifications** aren't sent. Notifications appear in the dashboard only.
- **Rate limiting** is per server instance (in memory). Move it to a shared store before launch.
- **Legal pages** (Privacy, Terms) are placeholders that need a lawyer's review.
- **Refunds** exist as a database status, but there's no refund flow yet.
