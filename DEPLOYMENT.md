# Deployment guide — StockPilot AI

Target: **Netlify** (Next.js) + **Supabase** (PostgreSQL) + **Paddle** (billing, merchant of record) + **Resend** (email) + **WhatsApp Cloud API** (optional).

> Netlify's free plan allows commercial projects, so it is enough to start charging. Build and runtime settings live in `netlify.toml`; the host does not need to be Netlify, but it must run the Next.js server and reach Supabase over TCP.
> The app does **not** run on Cloudflare Workers / Freebuff Sites as built: Workers cap CPU per invocation, `pg` needs TCP sockets (Hyperdrive on Workers), and the database layer uses `node:fs` and PGlite for local development.

---

## 0. Prerequisites

- A Netlify account and the repository pushed to GitHub/GitLab.
- A Supabase project (free tier is enough to start).
- A Paddle account with a verified seller and an approved domain (Paddle is the merchant of record, so it owns tax and card processing).
- Optional: Resend account, Meta WhatsApp Business account, OpenAI API key.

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

## 2. App (Netlify)

1. **Add new site → Import an existing project** and pick the repository. Framework preset: **Next.js**. `netlify.toml` supplies the build command (`bun run build`), `NODE_VERSION=22`, `BUN_VERSION=1` and the `@netlify/plugin-nextjs` runtime — do not retype those in the build settings, or the two drift apart.
2. Set environment variables (all scopes):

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
   | `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG` | optional, defaults `stockpilot_alert` / `en` (set `WHATSAPP_TEMPLATE_PARAM_NAME` only for a named variable) |
   | `PADDLE_API_KEY` | server-side API key — see §4 (runtime only, never `NEXT_PUBLIC_`) |
   | `PADDLE_WEBHOOK_SECRET` | notification signing secret for `/api/billing/paddle-webhook` — see §4 (runtime only, never `NEXT_PUBLIC_`) |
   | `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | publishable client-side token — inlined at build time, so set it with scope **Builds** (or **All**) |
   | `PADDLE_ENV` | `live` (default) or `sandbox` |
   | `PLATFORM_VAT_RATE` | `5` — VAT rate on StockPilot invoices. Applied **only** when `PLATFORM_TRN` is set; without a TRN the platform charges no VAT (leave both empty until you are VAT-registered) |
   | `PLATFORM_LEGAL_NAME`, `PLATFORM_TRN`, `PLATFORM_ADDRESS`, `PLATFORM_EMAIL` | seller details printed on invoice PDFs |
   | `SCHEMA_BOOTSTRAP` | leave unset in production (run `db:migrate` instead) |

   Netlify has no separate secret type: every value above is an environment variable, set in **Site configuration → Environment variables** with scope **All**. Only `NEXT_PUBLIC_*` values reach the browser, and only because the build inlines them — never prefix a server-side key with `NEXT_PUBLIC_`.

3. **Deploy site** (or push to the production branch). Netlify installs Bun, runs `bun run build`, and `@netlify/plugin-nextjs` packages the Next.js server for the function runtime.
4. Add the domain before billing goes live: **Domain management → Add a domain** → `stockpilotai.trade`. Keep DNS on Cloudflare: add a `www` `CNAME` (and an apex `CNAME`, which Cloudflare flattens) pointing at `<site>.netlify.app`, both **DNS only** (grey cloud) until Netlify has issued the certificate — a proxied record can break certificate validation, and Cloudflare's "Always Use HTTPS" plus Netlify's own redirect produces a loop. Then point `APP_ORIGIN` at the final `https://` URL and redeploy: emailed links are built from it, and Paddle's notification destination must use the same host.
5. Create the first platform admin against the production database **from your machine** (it uses `DATABASE_URL`):

   ```bash
   DATABASE_URL="postgresql://..." bun run scripts/create-admin.ts you@example.com
   ```

   If Bun cannot resolve the Supabase hostname (`DNSException: getaddrinfo ENOTFOUND ...pooler.supabase.com`) but Node can, run the same work against `DATABASE_URL` with Node instead. Node 22+ can run the TypeScript script directly:

   ```bash
   node --env-file=.env scripts/create-admin.ts you@example.com
   ```

   If that fails on extensionless imports, the equivalent insert is: `sha256`-free scrypt hash in the format `scrypt:<salt>:<hash>` (salt 16 random bytes hex, key 64 bytes, `N=16384, r=8, p=1`), then `insert into public.users (email, password_hash, full_name, is_super_admin, email_verified_at) values ($1,$2,'Platform Admin',true,now())`. Always qualify `public.users` — Supabase also has `auth.users`, and unqualified `users` can resolve to either.

6. Open `https://your-domain.com/api/health` — it should report `{"status":"ok","database":"external"}`.
7. Sign in, complete onboarding, and confirm the dashboard renders.

> The embedded database (`PGlite`) is only used when `DATABASE_URL` is empty. Never run production without `DATABASE_URL`: serverless filesystems are ephemeral.

---

## 3. Scheduled automation

The app exposes `GET|POST /api/cron/<job>` and `/api/cron/all`, authenticated with `Authorization: Bearer $CRON_SECRET`.

### Option A — Netlify scheduled function (simplest)

`netlify/functions/daily-cron.mjs` runs once a day at 03:00 UTC and calls the app's own cron route, so no job logic lives in the trigger:

```js
export const config = { schedule: "0 3 * * *" };
```

It `POST`s `${URL}/api/cron/all` with `Authorization: Bearer $CRON_SECRET`. `URL` is set by Netlify (the primary site URL); previews fall back to `DEPLOY_PRIME_URL`. If `URL`/`DEPLOY_PRIME_URL` or `CRON_SECRET` is missing it fails with `500` and a message naming the missing variable, rather than calling the route and getting a `503`. Netlify runs scheduled functions only on **production** deploys, so a preview never fires them.

One daily run is enough: each job self-deduplicates per business-local day/week/month and only sends a report when the business's configured time is reached. Raise the frequency if you want reports delivered closer to each timezone's `report_time`:

```js
export const config = { schedule: "0 * * * *" };
```

Set `CRON_SECRET` in **Site configuration → Environment variables** to the same value the app uses; nothing else is needed for the trigger to work.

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

## 3b. Error alerts

Three checks send one email to `PLATFORM_EMAIL` when something fails without telling anyone:

| What can fail | What sends the email |
| --- | --- |
| A page, route or server action throws | `src/instrumentation.ts` catches every unhandled request error and calls `sendPlatformAlert` in `src/lib/alerts.ts` |
| A cron job throws | `src/app/api/cron/[job]/route.ts` catches it, answers `500` and alerts |
| The Netlify trigger fails, or the site cannot be reached | `netlify/functions/daily-cron.mjs` emails before it returns an error |
| The daily run never starts at all | `.github/workflows/cron-watchdog.yml` checks `/api/health/cron` every hour and emails when the newest run is older than 26 hours, or a job failed in that window |

Set `RESEND_API_KEY`, `EMAIL_FROM` and `PLATFORM_EMAIL` on Netlify, and as GitHub secrets `RESEND_API_KEY`, `EMAIL_FROM` and `PLATFORM_EMAIL` for the two workflows. `ALERT_THROTTLE_MINUTES` (default 60) caps how often the same error can email you. Development errors stay in the console; set `ALERT_IN_DEV=true` to send them too.

Test it: `GET https://your-domain/api/health/cron` answers `200` with `{"status":"ok","lastRun":...,"ageHours":...}` while runs are healthy, and `503` with a `reason` when they stop. The watchdog workflow has a manual `stale` switch (fake failure) and a `test` switch (one test email) so you can see the email without breaking anything.

---

## 4. Paddle (card subscriptions)

Paddle is the merchant of record: it takes the card, handles tax and issues the buyer's receipt. The app never sees card data, so card processing stays out of its PCI scope. Three values are needed — two secrets and one publishable token.

1. **Catalog**: create the plans in Paddle → **Catalog → Products**. One product with six USD prices covers starter/business/professional × monthly/annual. The price ids are pinned in `PRICE_IDS` in `src/lib/paddle.ts`; override any of them per environment with `PADDLE_PRICE_STARTER_MONTHLY`, `PADDLE_PRICE_STARTER_ANNUAL`, … `PADDLE_PRICE_PROFESSIONAL_ANNUAL` (how you point a sandbox deployment at the sandbox catalog). Amounts are charged by Paddle and printed by the app from the `plans` table, so change both: Paddle's price and **/admin/settings**.
2. **Developer tools → Authentication → API keys**: copy the key into `PADDLE_API_KEY` (server-side only).
3. **Developer tools → Notifications → New destination**:
   - URL: `https://your-domain.com/api/billing/paddle-webhook`
   - Events: `transaction.completed`, `subscription.updated`, `subscription.canceled`, `transaction.payment_failed`
   - `customer.created` / `customer.updated` are deliberately not handled — nothing in the app keys off a customer record.
   - Copy the destination's **notification signing secret** (not the API key) into `PADDLE_WEBHOOK_SECRET`. Without it the route answers `500 {"error":"Webhook not configured"}`, so set the secret before the endpoint is expected to work.
4. **Developer tools → Authentication → Client-side tokens**: copy the token into `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`. It is publishable by design, but it is inlined at build time, so it must be set with scope **Builds** (or **All**) before the build runs; adding or changing it needs a redeploy, not a runtime-only change.
5. Set `PADDLE_ENV=live` (the default) or `sandbox`. The two catalogs have different price ids, tokens and webhook secrets, so a sandbox deployment needs its own full set.

**How a purchase flows.** The pricing page creates a transaction server-side (`createPaddleCheckout`) with the tenant in `custom_data`; Paddle charges its own price and appends the transaction id to the payment link, which is why `/checkout` exists — it reads `_ptxn` and opens the Paddle.js overlay with the client token. Nothing is activated by the browser coming back: the webhook is the only writer. It verifies `Paddle-Signature` (HMAC-SHA256 over `<ts>:<raw body>`, five-minute tolerance) against the **raw** body before parsing, and claims each event id in `payment_events` so a replay cannot double-apply.

**Verify against the deployment** (Paddle's notification log shows each delivery attempt and its response):

- A signed `transaction.completed` → `200 {"received":true,"status":"processed"}`; the subscription becomes `active` with `provider='paddle'`, the trial is cleared, and one `invoices` row appears.
- The same event replayed → `200 {"status":"duplicate"}`, no second invoice (`payment_events` uniqueness).
- A tampered body, or a signature older than five minutes → `401 {"error":"Invalid webhook signature"}` and no state change.
- **Billing → Open payment portal** mints a Paddle customer-portal session (`POST /customers/{id}/portal-sessions`) where the customer changes the card, cancels and downloads invoices. It needs a real Paddle customer id on the subscription row, so it cannot be exercised before the first live purchase.

**Legacy path.** The Stripe implementation (`createCheckoutSession`, `processStripeEvent`, `/api/billing/webhook`) is still in `src/lib/billing.ts` and still served for any subscription row with `provider='stripe'`, but nothing creates one — Paddle is the only checkout. `billingPortalUrl()` reads the provider off the row, so a customer id is never handed to the wrong provider. Another provider (Telr, Network International, PayTabs) slots into the same seam: `createCheckoutSession`, `activateSubscription`, `cancelSubscription` and a verified event handler, plus one `provider` value. No page or entitlement code changes.

---

## 5. Email (Resend)

1. Create a Resend account and **verify your sending domain** (SPF/DKIM records). The demo domain `stockpilotai.trade` is already verified — DKIM on `resend._domainkey`, SPF on the `send` return-path subdomain, and a `p=none` DMARC record useful for monitoring.
2. Create an API key → `RESEND_API_KEY`. A send-only (restricted) key is enough and is the safer choice; it cannot read the domain API, so check verification in the Resend dashboard instead.
3. Set `EMAIL_FROM="StockPilot AI <no-reply@stockpilotai.trade>"` — the address **must** be on the verified domain.
4. Set `EMAIL_REPLY_TO=support@stockpilotai.trade` once that address **accepts** inbound mail (see the receiving note below); verification, reset, invoice and alert mail then all carry it as `Reply-To`, so a customer who hits reply reaches a human instead of the no-reply sender. Leave the variable unset before then — a `Reply-To` pointing at an address with no MX record drops the reply silently, which is worse than no header at all. The header is added at send time by `emailReplyToHeader()` in `src/lib/notifications.ts`, so changing the variable needs a redeploy but no code change.

`onboarding@resend.dev` only delivers to the Resend account owner's address. Sending from it means verification and password-reset emails to customers silently fail, so never leave it in production: if `EMAIL_FROM` still names `resend.dev`, password resets are broken even though the app reports the email channel as configured.

**Receiving mail is a separate job.** A verified Resend domain only covers sending. With no MX record on the domain, `support@`, `billing@` and `privacy@` — the addresses printed on the marketing pages, the suspended-workspace notice and the invoice PDF — all bounce, and every customer reply to a `Reply-To` goes nowhere. The domain's nameservers are Cloudflare, so **Email Routing** (free) forwarding those addresses to one inbox is enough; without it the contact form is the only channel that reaches you. On an existing database, `support@` is stored in the `platform` settings row: update it in **/admin/settings**, since the seed only runs on a fresh database.

### Inbound: the three public addresses

1. **Enable Email Routing** for the zone (Cloudflare → Email → Email Routing). It writes the MX and SPF records itself; the nameservers are already Cloudflare's.
2. **Add the destination inbox and click the verification link** Cloudflare emails to it. An unverified destination drops every forward silently, so until that click the rules exist but deliver nothing.
3. **Create one rule per alias** — `support@`, `billing@`, `privacy@` — each forwarding to that inbox, and leave every rule **enabled**. The dashboard's switch reads "Enable …" whether the rule is on or off, so confirm with the Activity log (below) rather than by the label.
4. **Leave Catch-all disabled.** A typo such as `suport@` must bounce `550 Address not found` so the sender learns the address is wrong; a catch-all swallows it.

`scripts/setup-inbound-mail.mjs` does 3 and 4 through the API — run it with `--dry-run` first. It reads `CF_API_TOKEN` or an ignored `.cloudflare-token`, needs Zone:Read, Zone Settings:Write, Email Routing Rules:Write and Email Routing Addresses:Write, and detects existing rules instead of duplicating them. It cannot do step 2; that click is manual.

**Verify inbound before trusting it** — every failure mode here is silent:

- Send to each of the three addresses **from an outside account**, not the destination inbox.
- Cloudflare → Email Routing → **Activity log** (Last 24 hours): one row per message, `Result: Forwarded`. `Dropped`, `Rejected`, or no row at all means a missing rule or an unverified destination.
- A deliberate typo should bounce and should **not** appear in the log — rejection happens at the MX, before routing.
- A forward to the same Gmail account that sent it is often filed to Spam, and a copy can be suppressed as a duplicate Message-ID. Check Spam, and always test from a third-party address as well as your own.

**Verify the outbound side** from **Settings → Notification test**; failures show the exact provider response in **Integrations → Notification delivery log**. The `Reply-To` itself only shows up in the delivered message's headers: trigger a password reset, open it, and confirm `Reply-To: support@stockpilotai.trade` alongside `dkim=pass` and `spf=pass`. A missing header means the variable is not set in that environment.

Until configured, verification and reset links are shown in the UI (development convenience) and every notification is stored with a "not configured" reason.

---

## 6. WhatsApp (Meta Cloud API)

1. Create a Meta app with the WhatsApp product, add a business phone number, and get a **permanent** system-user token → `WHATSAPP_TOKEN`.
2. Copy the **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`.
3. Each business sets its own destination number in **Settings** and enables WhatsApp.
4. Outbound alerts use the approved template `WHATSAPP_TEMPLATE_NAME` (default `stockpilot_alert`) in language `WHATSAPP_TEMPLATE_LANG` (default `en`) with one body variable. Leave `WHATSAPP_TEMPLATE_PARAM_NAME` empty when the template uses a positional `{{1}}` variable (the working `stockpilot_alert` template does). Set it only if the variable is named (for example `stock_alert`). The template text needs a placeholder for the alert body. If the template fails, `sendWhatsApp()` falls back to free text, which only works inside the 24-hour customer service window.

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
10. Attempt a fake Paddle webhook with an invalid signature → HTTP 401, no state change.
11. Open `/checkout` without `_ptxn` → a clear "start from the pricing page" message, not a blank page.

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
- **Rotating secrets**: change `AUTH_SECRET` → all sessions are invalidated (users sign in again). Rotate provider keys in **Site configuration → Environment variables** and redeploy: a running deployment keeps the values it was built with, so an environment change takes effect only on a new deploy.

---

## 9. Scaling notes

- The app is stateless; Netlify runs the Next.js server as functions and scales them horizontally. Use the pooled connection string and keep `DATABASE_POOL_MAX` low.
- Rate limiting and job deduplication are Postgres-backed, so they remain correct across instances.
- Product queries are limited (50/page, max 200) and indexed by `(business_id, deleted_at)`, `(business_id, current_quantity, min_stock)` and `(business_id, expiry_date)`.
- For very large catalogues, move the AI tool queries behind aggregate views; the tool surface stays the same.
