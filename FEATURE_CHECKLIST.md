# StockPilot AI — feature checklist

Status legend: ✅ implemented and exercised · 🔑 implemented, requires external credentials · ⚠️ partial / documented limitation

## Phase 1 — Foundation
- ✅ Next.js 16 App Router, TypeScript, Tailwind v4, component system, light/dark mode
- ✅ PostgreSQL schema (33 tables) with UUID keys, FKs, checks, indexes, timestamps, soft delete
- ✅ Migrations (`db/schema.sql`, `db/seed.sql`) and `bun run db:migrate`
- ✅ Registration, login, logout, email verification, forgot/reset password
- ✅ Session cookies (hashed tokens), server-side role checks, protected routes (middleware + per-action)
- ✅ Business onboarding (name, category, location/timezone, currency, contact, alerts, plan, sample data)
- ✅ Multiple businesses per owner: sidebar switcher, "Add business" wizard, active tenant stored on the session
- ✅ Dashboard with real figures

## Phase 2 — Inventory
- ✅ Products: SKU, barcode, category, description, unit, prices, min/max, supplier, location, image URL, status
- ✅ Multiple batches per product with expiry and manufacturing date
- ✅ Create / edit / archive (soft delete) with owner-only permissions
- ✅ Search by name/SKU/barcode, category and status filters, low-stock and expiring filters
- ✅ Stock movements: received, issued, sold, damaged, expired, adjustment, return
- ✅ FIFO batch consumption, batch override, insufficient-stock rejection, atomic transactions
- ✅ Immutable ledger enforced by a database trigger
- ✅ CSV import (file or paste) with validation and per-row error reporting
- ✅ CSV export (products, ledger) and import template download
- ✅ Bulk stock updates through CSV import
- ✅ Suppliers and categories management
- ✅ Purchase orders: draft → owner approval → receive (creates audited receipts)

## Phase 3 — Automation
- ✅ Expiry scan with configurable ladder (default 30/14/7/3/0), deduplicated per batch/threshold
- ✅ Low-stock detection on movement + nightly scan, alert auto-resolve when stock recovers
- ✅ Daily / weekly / monthly report generation (stored, viewable, CSV download)
- 🔑 Email delivery (Resend) — configured status shown in-app; failures recorded with reason
- 🔑 WhatsApp delivery — same behaviour; uses the approved Meta template `stockpilot_alert` first, then falls back to free text
- ✅ Job runner with per-business/day dedup keys, 3 retries, execution log, admin trigger
- ✅ Secured cron endpoints + admin automation dashboard
- ✅ Cleanup job (sessions, notifications, rate limits, job logs)
- ✅ System health snapshot

## Phase 4 — Intelligence
- ✅ AI inventory assistant with 9 read-only tools, business scoping, rate limiting, usage logging
- 🔑 Model calls require `OPENAI_API_KEY` (UI explains this instead of faking answers)
- ✅ Reorder engine: min/max, 30-day usage, supplier lead time, pending POs, history-vs-threshold labelling
- ✅ Analytics: valuation, category mix, monthly in/out/waste, wastage ranking, expiry risk, date ranges

## Phase 5 — Commerce & support
- ✅ Plans seeded (15 / 29 / 59 USD monthly, 150 / 290 / 590 USD annual) editable from the admin console
- ✅ Trials, monthly/annual intervals, activation, cancellation at period end, resume, invoices
- ✅ VAT at the platform rate (default 5%) with subtotal/VAT/total snapshots and downloadable PDF tax invoices
- ✅ Entitlements computed per request; product/staff limits and AI gating enforced server-side
- ✅ Read-only mode after a lapse (data always exportable)
- ✅ Paddle checkout + customer portal; webhooks signature-verified and idempotent
- ⚠️ Alternative local payment provider: adapter interface documented, not implemented
- ✅ Support: FAQ knowledge base, AI first-line answer with escalation rules, tickets, threaded replies, close
- 🔑 Support email notifications depend on the email integration

## Phase 6 — Platform administration
- ✅ Separate `/admin` area with server-side super-admin verification
- ✅ Overview: businesses, active/trial/past-due/cancelled, MRR/ARR, churn, new registrations, system health
- ✅ Users: create super admin, grant/revoke admin, reset password, suspend/reactivate sign-in, delete test account
- ✅ Customers: suspend/reactivate, change plan, inspect usage
- ✅ Subscriptions: status, provider, period end, extend trial
- ✅ Revenue: MRR, collected, outstanding, monthly invoiced chart, failed payments
- ✅ Automation: run log, failures, run-any-job
- ✅ Support inbox: threads, AI replies, human replies, status changes
- ✅ Settings: plan pricing/limits, platform settings, notification subject templates
- ✅ Audit log written for auth, inventory, billing, team, admin and support actions
- ✅ RLS policies for Supabase (`db/rls.sql`)

## Phase 7 — Quality
- ✅ Unit tests for domain rules (movements, FIFO, expiry, reorder, run keys, entitlements, CSV)
- ✅ Database tests (real Postgres engine): schema, tenant isolation, ledger immutability, dedupe, idempotency
- ✅ Paddle price-map and webhook signature tests
- ✅ Password hashing tests
- ✅ TypeScript strict mode, production build
- ✅ README, deployment guide, env template, this checklist
- ⚠️ No end-to-end browser test suite (Playwright) — manual smoke test documented in DEPLOYMENT.md
- ⚠️ No load/performance testing performed

## Explicitly out of scope (documented)
- Native `.xlsx` parsing (CSV export required)
- File uploads / image storage (URLs only)
- Multi-currency conversion
- POS integration
- Mobile apps
