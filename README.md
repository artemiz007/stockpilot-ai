# StockPilot AI

AI-powered inventory and expiry management for groceries, restaurants, cloud kitchens, warehouses and food distributors. A multi-tenant subscription SaaS: real database-backed inventory, audited stock movements, scheduled expiry and low-stock automation, an AI assistant grounded in your own data, Paddle billing, a support desk and a platform admin console.

---

## 1. What is implemented

| Area | Status |
| --- | --- |
| Authentication (register, login, logout, email verification, forgot/reset password, sessions) | ✅ Working |
| Business onboarding (profile, timezone, currency, alert preferences, plan, CSV or sample data) | ✅ Working |
| Inventory (products, categories, suppliers, batches, barcodes, search/filter, archive) | ✅ Working |
| Stock movements (received, sold, issued, damaged, expired, return, adjustment) with FIFO batches | ✅ Working |
| CSV import + export (products, ledger, report CSV) | ✅ Working |
| Expiry management (per-batch ladder 30/14/7/3/0 days, deduplicated alerts, value at risk) | ✅ Working |
| Low-stock detection + reorder recommendations (usage history, lead time, open POs) | ✅ Working |
| Purchase orders (draft → owner approval → receive stock) | ✅ Working |
| Dashboard analytics (valuation, activity, category mix, wastage, expiring stock) | ✅ Working |
| Scheduled reports (daily/weekly/monthly, timezone aware, email/WhatsApp delivery) | ✅ Working (delivery needs credentials) |
| AI inventory assistant (tool calling, read-only, per-business scoped, usage logged) | ✅ Working (needs `OPENAI_API_KEY`) |
| Support (FAQ knowledge base, AI first-line answer, tickets, escalation, admin replies) | ✅ Working |
| Subscriptions (3 plans, monthly/annual, trials, cancel, invoices, plan limits enforced) | ✅ Working |
| Paddle checkout + webhooks (signature verified, idempotent) | ✅ Working — live purchase verified |
| Super-admin console (customers, subscriptions, revenue, automation, support, pricing) | ✅ Working |
| Automation engine (10 jobs, dedup keys, retries, execution log, cron endpoint) | ✅ Working |
| Audit logging, rate limiting, tenant isolation, RLS policies for Supabase | ✅ Working |
| Automated tests (business rules, schema invariants, tenant isolation, ledger immutability) | ✅ 66 tests in 4 suites |

See `FEATURE_CHECKLIST.md` for the detailed done/pending list and `DEPLOYMENT.md` for production steps.

---

## 2. Stack and architecture decisions

- **Next.js 16 (App Router) + React 19 + TypeScript**, server components for reads and server actions for writes. Tailwind CSS v4 with a small shadcn-style component set, Lucide icons, Recharts for charts.
- **PostgreSQL** as the single source of truth (`db/schema.sql`).
  - **Local development needs no database install**: the app uses an embedded PostgreSQL (PGlite, real Postgres compiled to WASM) persisted in `./.data/pg`.
  - **Production**: set `DATABASE_URL` to a Supabase (or any) Postgres connection string — the same SQL, the same schema. PGlite is never used in production if `DATABASE_URL` is set.
- **Authentication** is implemented in-app (scrypt password hashing, hashed session tokens in an HTTP-only cookie, role checks on every server action). This keeps the product runnable without third-party credentials. `db/rls.sql` adds Supabase Row Level Security policies keyed to the same tenant model, so a hosted deployment is protected at the database layer as well.
- **Tenant isolation** is resolved server-side from the session (`getBusinessContext()`); business ids are never taken from request bodies.
- **Billing** is a provider adapter (`src/lib/billing.ts`). Paddle is the live provider (merchant of record); the interface (`createCheckoutSession`, `activateSubscription`, `cancelSubscription`, and a verified event handler) is where a UAE provider such as Telr or Network International is substituted. The original Stripe implementation is kept as a legacy adapter for any subscription row with `provider='stripe'`, and nothing new creates one.
- **Automation** is a job runner plus secured HTTP endpoints, so it runs on a Netlify scheduled function, n8n, GitHub Actions or a container cron. It never depends on a browser being open.

```
src/
  app/
    (marketing)/          public site: home, features, pricing, about, contact, faq, legal
    (auth)/               login, register, forgot/reset password, verify email
    onboarding/           guided business setup
    (app)/                authenticated workspace (dashboard, inventory, movements, expiry,
                          low-stock, purchase-orders, assistant, analytics, reports, team,
                          integrations, billing, settings, support)
    admin/                platform console (overview, customers, subscriptions, revenue,
                          automation, support, settings)
    actions/              server actions (auth, inventory, purchasing, billing, team,
                          settings, support, reports, ai, admin, public)
    api/                  cron jobs, Paddle webhook, CSV export, report download, health
  components/             UI primitives, shell, charts, feature components
  lib/                    db, auth, domain rules, inventory engine, queries, reports,
                          automation, ai, billing, notifications, support, audit
db/
  schema.sql              all tables, indexes, constraints, immutability trigger
  seed.sql                plans, FAQ, platform settings
  rls.sql                 Supabase row-level security policies
scripts/                  migrate, seed demo workspace, create platform admin
tests/                    vitest suites
```

---

## 3. Run locally

Requirements: **Bun 1.1+** (recommended; npm/pnpm also work) and Node 20+ for the Next.js runtime.

```bash
bun install
cp .env.example .env
```

Generate the required secret and put it in `.env`:

```bash
openssl rand -hex 32      # -> AUTH_SECRET=...
# Windows Git Bash: use the same command, or: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Start the app:

```bash
bun run dev               # http://localhost:3000
```

### Local database

A local run uses an embedded PostgreSQL in `.data/pg`. It needs no install, and no `DATABASE_URL`.

- **Use the live Supabase database for a local run:** find `DATABASE_URL` in `.env` or `.env.local` and delete the leading `#` from that line. Add the `#` back to return to the embedded database. While it is uncommented, everything you do in the app writes to the live database.
- **Stop the dev server with `npm run dev:stop` (or `bun run dev:stop`), or with Ctrl+C.** Both close the embedded database before the process exits. `dev:stop` calls the local `/api/dev/stop` route, which only answers a request from this machine and does not exist in production.
- **Never force-kill the dev server** (closing the window, `taskkill /F`, a crash). That can corrupt the embedded database.
- **If the database cannot be opened**, the app now explains it instead of printing a raw abort. Stop any other dev server, then run `npm run db:recover`. It moves `.data/pg` to `.data/pg-broken-<timestamp>` and the next start creates a new, empty database. Your remote database is not affected.

The database schema and seeds are applied automatically on first request (embedded Postgres in `.data/pg`). Then:

1. Open http://localhost:3000/register and create an account.
2. Complete onboarding — choose "Add sample catalogue" to get 12 products with batches, expiry dates and history.
3. Create a platform admin (for `/admin`):

```bash
bun run scripts/create-admin.ts you@example.com
```

Or seed a ready-made demo workspace:

```bash
bun run db:seed           # demo@stockpilot.ai / Demo1234!
```

Other commands:

```bash
bun run db:migrate        # apply db/schema.sql + db/seed.sql to the configured database
bun run typecheck         # tsc --noEmit
bun run test              # vitest (business rules + schema invariants)
bun run build             # production build
```

---

## 4. Environment variables

All variables are documented in `.env.example`. Summary:

| Variable | Required | Purpose |
| --- | --- | --- |
| `AUTH_SECRET` | yes | Signs session tokens; app refuses to start auth without it |
| `APP_ORIGIN` | recommended | Absolute origin for emailed links and Paddle redirects |
| `DATABASE_URL` | production | Postgres/Supabase connection string; omit locally |
| `DATABASE_SSL`, `DATABASE_POOL_MAX`, `PGLITE_PATH` | no | Database transport and local storage options |
| `CRON_SECRET` | production | Bearer secret for `/api/cron/*` |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL` | for AI | Inventory + support assistant |
| `RESEND_API_KEY`, `EMAIL_FROM` | for email | Verification, resets, alerts, reports |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | for WhatsApp | Alert/report delivery |
| `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`, `PADDLE_ENV` | for card billing | Checkout, renewals, invoices, webhooks |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | legacy only | Old Stripe adapter; not used for new checkouts |

Never commit `.env`. Nothing here is exposed to the browser; the integrations page displays only configured/not-configured status.

---

## 5. How the important parts work

### Stock accuracy
Every quantity change is a row in `stock_transactions` (immutable, enforced by a database trigger) written inside a `BEGIN … COMMIT` with `SELECT … FOR UPDATE` on the product. Batch balances are updated, the product balance is recomputed from its batches, and outbound movements consume batches FIFO by expiry date. Manual corrections are new adjustment rows, never edits.

### Expiry alerts
Each product opts in with `track_expiry`. `evaluateExpiry()` picks the **smallest reached threshold** (e.g. 5 days left with a 30/14/7/3/0 ladder → the 7-day alert), and the alert's dedupe key includes the batch and threshold, so the same alert can never be sent twice. The nightly scan also resolves alerts for batches that were consumed.

### Low stock and reorders
A product is low when `current_quantity <= min_stock` and `min_stock > 0`. Reorder quantity = target − on hand − open PO quantity, where target is the configured maximum, otherwise `min + (average daily usage × supplier lead time)`. Suggestions are labelled **history** or **threshold** so an estimate is never presented as a fact. Nothing is ordered without owner approval.

### AI assistant
The model receives a fixed system prompt and nine read-only tools (`get_inventory_summary`, `list_low_stock`, `list_expiring`, `list_alerts`, `search_products`, `get_wastage`, `get_recent_movements`, `get_reorder_suggestions`, `get_stock_value`). Each tool is scoped by the session's business id; the model cannot pass a different tenant. Calls are rate limited (60/hour/business) and logged in `ai_usage_logs`. Actions that change data are refused and pointed to the UI.

### Automation
`runScheduledJob(name)` claims a unique `(job, run_key)` row in `automation_jobs` — the run key is the business-local date/week/month — so duplicate or concurrent runs are skipped, not duplicated. Failures retry three times and are recorded with the error. Jobs: expiry scan, low-stock scan, daily/weekly/monthly reports, subscription renewals, trial reminders, payment reminders, cleanup, system health.

```bash
# Run everything (also usable from n8n / any scheduler)
curl -X POST https://your-domain/api/cron/all -H "Authorization: Bearer $CRON_SECRET"
```

### Billing
Plans live in the `plans` table and are editable in `/admin/settings`, so entitlements are never hard-coded in pages. Entitlements are derived per request from the subscription + plan (`computeEntitlements`) and enforced in server actions: product limits, staff limits, AI access, read-only mode after a lapse. A payment-success page cannot activate access — only a verified webhook (or an admin action) updates the subscription, and each provider event is recorded once by unique `(provider, event_id)`.

---

## 6. Security notes

- Passwords: scrypt with per-user salt, constant-time comparison. Sessions: 32-byte random tokens, only the HMAC is stored, HTTP-only + SameSite=Lax cookie.
- Every server action calls `requireBusiness()` / `requireOwner()` / `requireSuperAdmin()`; staff cannot reach billing, team management, product editing or other tenants.
- Rate limiting on login, registration, password reset, AI, support and report generation (Postgres-backed, works across serverless instances).
- Paddle webhooks verify signatures against the raw body before any state change.
- Input validation with Zod on every form; SQL uses bound parameters throughout.
- Audit log for sensitive actions (auth, products, movements, billing, team, admin, support).
- Response headers: `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, camera-restricted permissions.
- Uploads: only CSV text up to 2 MB is accepted for import; product images are URLs, not file uploads.

---

## 7. Tests

```bash
bun run test
```

- `tests/domain.test.ts` — movement direction, FIFO batch allocation and shortfalls, expiry ladder and dedupe thresholds, reorder maths (max target, lead time, pending POs, no-history), run keys across timezones, entitlements (trial, lapse, past due), pricing, CSV parsing/escaping.
- `tests/database.test.ts` — applies the real schema to a real Postgres engine and asserts: plan seeds, cross-business SKU isolation, tenant-scoped queries, ledger immutability (update/delete rejected), zero-quantity rejection, low-stock predicate, alert dedupe, automation job claims, payment event idempotency.
- `tests/paddle.test.ts` — price-map lookups and environment overrides, webhook signature accept/reject, stale timestamp, malformed header, missing secret.
- `tests/password.test.ts` — hashing, salting, wrong password, malformed hash, policy, token entropy.

Not covered by automated tests (verified manually during development): browser UI flows, Paddle live webhooks, Resend/WhatsApp delivery, PGlite-vs-Supabase parity of every query.

---

## 8. Deployment

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for the full walkthrough (Supabase project + migrations + RLS, Netlify env vars, Paddle webhook, cron scheduling, WhatsApp/email setup, smoke tests, backups).

Short version:

```bash
# 1. Create a Supabase project and copy the pooled connection string
# 2. In .env locally: DATABASE_URL=postgres://... ; then
bun run db:migrate
psql "$DATABASE_URL" -f db/rls.sql      # defence in depth

# 3. Deploy to Netlify, set env vars (AUTH_SECRET, APP_ORIGIN, DATABASE_URL,
#    CRON_SECRET, integration keys), then:
curl -X POST https://your-domain/api/cron/all -H "Authorization: Bearer $CRON_SECRET"
```

---

## 9. Integrations that still require credentials

| Integration | What works without it | Env vars needed |
| --- | --- | --- |
| OpenAI | Assistant UI, tools and logging exist; answers return a clear "not configured" message | `OPENAI_API_KEY` |
| Resend email | In-app notifications and the delivery log still record every alert; verification/reset links are surfaced in the UI instead of emailed | `RESEND_API_KEY`, `EMAIL_FROM` |
| WhatsApp Cloud API | Alerts are logged with an explicit "not configured" failure | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` |
| Paddle | Trials and admin/manual activation work; card checkout opens once the keys below are set | `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` |
| Platform tax identity | Seller details default to "StockPilot AI"; VAT is only added once a seller TRN is configured | `PLATFORM_TRN`, `PLATFORM_VAT_RATE`, `PLATFORM_LEGAL_NAME`, `PLATFORM_ADDRESS`, `PLATFORM_EMAIL` |
| n8n | The cron endpoints and job log are ready to be called by an n8n workflow | `CRON_SECRET` on both sides |

---

## 10. Known limitations

1. **Image storage**: products accept an image URL; there is no upload/storage bucket wired yet (Supabase Storage is the intended target).
2. **Excel**: `.xlsx` is not parsed directly — export to CSV UTF-8 first (template provided in-app).
3. **One active business per owner** in the UI. Staff may belong to several businesses (the session stores the active one), but there is no business switcher yet.
4. **Email templates** are HTML generated in code; the admin can edit subject lines and the footer, not the full body layout.
5. **VAT** is applied at one platform-wide rate (`PLATFORM_VAT_RATE`, default 5%) and **only when a seller TRN (`PLATFORM_TRN`) is set** — without a TRN the platform is not VAT-registered, so invoices carry no VAT and are not titled "tax invoice". The buyer's TRN comes from Settings; seller details come from `PLATFORM_*` env vars. Multi-jurisdiction VAT and per-customer tax rules are not modelled.
6. **Barcode scanning** uses camera input in the product search field at the OS level; there is no dedicated scanner component with continuous scanning.
7. **Embedded Postgres is single-process**: it is for development and evaluation only. Production must set `DATABASE_URL`.
8. **Refunds/credit notes** are not modelled in the database; cancellations stop future renewals only. The published refund policy (`/refunds`) describes the process, and refunds are issued manually against the original payment.
9. **Support replies from the admin console** are stored in-app; outbound email notifications for ticket replies depend on the email integration.

---

## 11. Roadmap

- Supabase Storage for product images and invoice PDFs.
- Direct `.xlsx` import and column mapping UI.
- Multi-business switcher for owners of several stores.
- Barcode scanner component with continuous scanning.
- WhatsApp template messages (instead of free-form text) for production-compliant messaging.
