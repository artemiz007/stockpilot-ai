# Deployment guide — StockPilot AI

Target: **Vercel** (Next.js) + **Supabase** (PostgreSQL) + **Stripe** (billing) + **Resend** (email) + **WhatsApp Cloud API** (optional).

> Vercel's free Hobby plan is for non-commercial use. If you will charge customers, use a plan that permits commercial use or another Node host.
> The app does **not** run on Cloudflare Workers / Freebuff Sites as built: the database layer uses `node:fs` and PGlite for local development.

---

## 0. Prerequisites

- A Vercel account and the repository pushed to GitHub/GitLab.
- A Supabase project (free tier is enough to start).
- Optional: Stripe account, Resend account, Meta WhatsApp Business account, OpenAI API key.

---

## 1. Database (Supabase)

1. Create a project at https://supabase.com. Choose the region closest to your customers (e.g. `ap-south-1` / `me-central-1`).
2. **Project settings → Database → Connection string → URI** and copy the **connection pooler** URI (port `6543`). It looks like:

   ```
   postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
   ```

3. Apply the schema and seeds from your machine:

   ```bash
   cp .env.example .env
   # put the pooled URI in DATABASE_URL, then:
   bun run db:migrate
   ```

   The script creates every table, index, constraint and trigger, then inserts the three plans, the FAQ articles and platform settings. It is idempotent — safe to re-run after a schema update.

   The app bootstraps `db/schema.sql` automatically **only for the embedded local database**. When `DATABASE_URL` is set it expects this migration to have run. Keep `bun run db:migrate` in your release process (or run it once before the first deploy and after every schema change). `SCHEMA_BOOTSTRAP=true` forces the old behaviour, but only use it on a host that ships `db/*.sql` with the app.

4. **Apply Row Level Security** (defence in depth; the app already scopes every query server-side):

   ```bash
   psql "$DATABASE_URL" -f db/rls.sql
   ```

   RLS policies map Supabase's `auth.jwt() ->> 'email'` to the app's `users` table. If you later move fully to Supabase Auth, keep the email in the JWT and these policies continue to work.

5. Verify:

   ```sql
   select code, monthly_price from plans order by sort_order;   -- starter/business/professional
   select count(*) from faq_articles;                           -- 8
   ```

**Connection notes**

- Use the **pooled** connection string for serverless; direct connections exhaust Postgres slots.
- `DATABASE_SSL` is detected automatically for `*.supabase.co` hosts.
- Keep `DATABASE_POOL_MAX` at 5–10 on serverless.

---

## 2. App (Vercel)

1. Import the repository in Vercel. Framework preset: **Next.js**. Build command `bun run build`, install command `bun install`, output default.
2. Set environment variables (Production **and** Preview):

   | Name | Value |
   | --- | --- |
   | `AUTH_SECRET` | 32+ random bytes (`openssl rand -hex 32`) |
   | `APP_ORIGIN` | `https://your-domain.com` (no trailing slash) |
   | `DATABASE_URL` | Supabase pooled URI |
   | `CRON_SECRET` | 32+ random bytes |
   | `OPENAI_API_KEY` | optional, enables the assistant |
   | `OPENAI_MODEL` | `gpt-4o-mini` (or your chosen model) |
   | `RESEND_API_KEY`, `EMAIL_FROM` | optional, enables email |
   | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | optional, enables WhatsApp |
   | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | optional, enables card billing |
   | `PLATFORM_VAT_RATE` | `5` — VAT rate on StockPilot invoices. Applied **only** when `PLATFORM_TRN` is set; without a TRN the platform charges no VAT (leave both empty until you are VAT-registered) |
   | `PLATFORM_LEGAL_NAME`, `PLATFORM_TRN`, `PLATFORM_ADDRESS`, `PLATFORM_EMAIL` | seller details printed on invoice PDFs |
   | `SCHEMA_BOOTSTRAP` | leave unset in production (run `db:migrate` instead) |

3. Deploy.
4. Create the first platform admin against the production database **from your machine** (it uses `DATABASE_URL`):

   ```bash
   DATABASE_URL="postgresql://..." bun run scripts/create-admin.ts you@example.com
   ```

   If Bun cannot resolve the Supabase hostname (`DNSException: getaddrinfo ENOTFOUND ...pooler.supabase.com`) but Node can, run the same work against `DATABASE_URL` with Node instead. Node 22+ can run the TypeScript script directly:

   ```bash
   node --env-file=.env scripts/create-admin.ts you@example.com
   ```

   If that fails on extensionless imports, the equivalent insert is: `sha256`-free scrypt hash in the format `scrypt:<salt>:<hash>` (salt 16 random bytes hex, key 64 bytes, `N=16384, r=8, p=1`), then `insert into public.users (email, password_hash, full_name, is_super_admin, email_verified_at) values ($1,$2,'Platform Admin',true,now())`. Always qualify `public.users` — Supabase also has `auth.users`, and unqualified `users` can resolve to either.

5. Open `https://your-domain.com/api/health` — it should report `{"status":"ok","database":"external"}`.
6. Sign in, complete onboarding, and confirm the dashboard renders.

> The embedded database (`PGlite`) is only used when `DATABASE_URL` is empty. Never run production without `DATABASE_URL`: serverless filesystems are ephemeral.

---

## 3. Scheduled automation

The app exposes `GET|POST /api/cron/<job>` and `/api/cron/all`, authenticated with `Authorization: Bearer $CRON_SECRET`.

### Option A — Vercel Cron (simplest)

`vercel.json` is included with a daily run at 03:00 UTC:

```json
{
  "crons": [
    { "path": "/api/cron/all", "schedule": "0 3 * * *" }
  ]
}
```

Vercel sends `GET` with `Authorization: Bearer $CRON_SECRET` when the variable exists. One daily run is enough: each job self-deduplicates per business-local day/week/month and only sends a report when the business's configured time is reached. On plans that allow more frequent cron, raise the frequency if you want reports delivered closer to each timezone's `report_time`:

```json
{ "crons": [ { "path": "/api/cron/all", "schedule": "0 * * * *" } ] }
```

### Option B — n8n

1. Create a **Schedule Trigger** workflow (e.g. hourly).
2. Add an **HTTP Request** node: `POST https://your-domain.com/api/cron/all`, header `Authorization: Bearer <CRON_SECRET>`.
3. Branch on the JSON response to alert your team on `"status":"failed"` results.

### Verification

```bash
curl -s -X POST https://your-domain.com/api/cron/expiry_scan \
  -H "Authorization: Bearer $CRON_SECRET" | jq
```

Expected: `{"ok":true,"job":"expiry_scan","results":[...]}`. Re-running the same day returns `"status":"skipped"` per business — that is the deduplication working. Every run is visible in **/admin/automation**.

---

## 4. Stripe (card subscriptions)

1. **Products → Pricing**: you do not need to create products — checkout uses inline `price_data` from the `plans` table. Change prices in **/admin/settings**.
2. **Developers → API keys**: copy the secret key into `STRIPE_SECRET_KEY`.
3. **Developers → Webhooks → Add endpoint**:
   - URL: `https://your-domain.com/api/billing/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`
   - Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Test with the Stripe CLI against your deployment:

   ```bash
   stripe listen --forward-to https://your-domain.com/api/billing/webhook
   ```

5. Verify: complete a test checkout → the subscription becomes `active`, an invoice row appears, and the same webhook replayed does **not** create a second invoice (`payment_events` unique constraint).

**Switching to a UAE provider** (Telr, Network International, PayTabs): implement the same four functions in `src/lib/billing.ts` (`createCheckoutSession`, `activateSubscription`, `cancelSubscription`, and a verified event handler replacing `processStripeEvent`) and point the webhook route at it. No page or entitlement code changes.

---

## 5. Email (Resend)

1. Create a Resend account and **verify your sending domain** (SPF/DKIM records).
2. Create an API key → `RESEND_API_KEY`.
3. Set `EMAIL_FROM="StockPilot AI <no-reply@your-domain.com>"` — the domain must match the verified one.

`onboarding@resend.dev` only delivers to the Resend account owner's address. Do not use it for a public launch: verification and password-reset emails to customers will fail (reset links are never exposed in production).
4. Test from **Settings → Notification test**. Failures show the exact provider response in **Integrations → Notification delivery log**.

Until configured, verification and reset links are shown in the UI (development convenience) and every notification is stored with a "not configured" reason.

---

## 6. WhatsApp (Meta Cloud API)

1. Create a Meta app with the WhatsApp product, add a business phone number, and get a **permanent** system-user token → `WHATSAPP_TOKEN`.
2. Copy the **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`.
3. Each business sets its own destination number in **Settings** and enables WhatsApp.
4. Note: free-form messages work inside the 24-hour customer service window. For reliable outbound alerts, register **message templates** in Meta and switch `sendWhatsApp()` to a template payload (documented limitation).

---

## 7. Post-deploy smoke test

1. `/api/health` → status ok, database external.
2. Register a new account → verify the row in Supabase (`users`, then `businesses` after onboarding).
3. Add a product with opening stock → check `inventory_batches`, `stock_transactions`, `products.current_quantity` are consistent.
4. Record a sale → quantity decreases; try selling more than on hand → rejected with a clear message.
5. Import the CSV template → products appear, quantities recorded as `IMPORT` receipts.
6. Run `/api/cron/expiry_scan` → alerts appear in **Expiry** and notifications are recorded once.
7. Ask the AI assistant a question (if configured) → answer cites your figures; ask it to change stock → it refuses.
8. Create a second business (separate account) → confirm it cannot see the first business's data by any URL manipulation (`/inventory/<other-id>` returns 404).
9. Invite a staff user → they cannot open `/billing` or `/team`.
10. Attempt a fake Stripe webhook with an invalid signature → HTTP 400, no state change.

---

## 8. Backups and operations

- **Supabase**: enable Point-in-Time Recovery (paid) or schedule `pg_dump`:

  ```bash
  pg_dump "$DATABASE_URL" --no-owner --format=custom -f stockpilot-$(date +%F).dump
  ```

  Restore with `pg_restore --clean --if-exists -d "$DATABASE_URL" stockpilot-YYYY-MM-DD.dump`.
- **Audit log**: `/admin` → customers/support actions are logged in `audit_logs`; query it for incident review.
- **Failed automation**: `/admin/automation` lists failures with the error and lets you re-run a job.
- **Cleanup job**: removes expired sessions, notifications older than 90 days, stale rate-limit rows and job logs older than 30 days.
- **Rotating secrets**: change `AUTH_SECRET` → all sessions are invalidated (users sign in again). Rotate provider keys in Vercel and redeploy.

---

## 9. Scaling notes

- The app is stateless; scale Vercel functions horizontally. Use the pooled connection string and keep `DATABASE_POOL_MAX` low.
- Rate limiting and job deduplication are Postgres-backed, so they remain correct across instances.
- Product queries are limited (50/page, max 200) and indexed by `(business_id, deleted_at)`, `(business_id, current_quantity, min_stock)` and `(business_id, expiry_date)`.
- For very large catalogues, move the AI tool queries behind aggregate views; the tool surface stays the same.
