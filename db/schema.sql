-- StockPilot AI — PostgreSQL schema
-- Portable: runs on Supabase Postgres or the local embedded Postgres (PGlite).
-- Idempotent: safe to re-run.

-- ============ identity ============
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  full_name text not null default '',
  is_super_admin boolean not null default false,
  suspended_at timestamptz,
  email_verified_at timestamptz,
  verification_token text,
  reset_token text,
  reset_expires_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_users_verify on users (verification_token);
create index if not exists idx_users_reset on users (reset_token);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id uuid not null references users(id) on delete cascade,
  business_id uuid,
  ip text,
  user_agent text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_sessions_user on sessions (user_id);

-- ============ tenancy ============
create table if not exists businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  category text not null default 'grocery',
  country text not null default 'US',
  timezone text not null default 'UTC',
  currency text not null default 'USD',
  tax_number text,
  contact_email text,
  contact_phone text,
  address text,
  logo_url text,
  status text not null default 'active' check (status in ('active','suspended','closed')),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('owner','staff')),
  status text not null default 'active' check (status in ('active','invited','disabled')),
  invited_email text,
  invite_token text,
  invited_by uuid references users(id),
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);
create index if not exists idx_members_user on business_members (user_id);
create index if not exists idx_members_business on business_members (business_id);

-- ============ catalog ============
create table if not exists product_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (business_id, name)
);

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  contact_name text,
  email text,
  phone text,
  lead_time_days integer not null default 3 check (lead_time_days >= 0),
  notes text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists idx_suppliers_business on suppliers (business_id);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  sku text not null,
  barcode text,
  category_id uuid references product_categories(id) on delete set null,
  description text,
  unit text not null default 'pcs',
  purchase_price numeric(12,2) not null default 0 check (purchase_price >= 0),
  selling_price numeric(12,2) not null default 0 check (selling_price >= 0),
  current_quantity numeric(14,3) not null default 0,
  min_stock numeric(14,3) not null default 0 check (min_stock >= 0),
  max_stock numeric(14,3) default null,
  supplier_id uuid references suppliers(id) on delete set null,
  storage_location text,
  track_expiry boolean not null default false,
  image_url text,
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (business_id, sku)
);
create index if not exists idx_products_business on products (business_id) where deleted_at is null;
create index if not exists idx_products_low on products (business_id, current_quantity, min_stock);
create index if not exists idx_products_barcode on products (business_id, barcode);

create table if not exists inventory_batches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  batch_number text,
  quantity numeric(14,3) not null default 0,
  unit_cost numeric(12,2) not null default 0,
  manufactured_on date,
  expiry_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, batch_number)
);
create index if not exists idx_batches_product on inventory_batches (product_id);
create index if not exists idx_batches_expiry on inventory_batches (business_id, expiry_date);

-- ============ movements ============
create table if not exists stock_transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  product_id uuid not null references products(id) on delete restrict,
  batch_id uuid references inventory_batches(id) on delete set null,
  type text not null check (type in ('received','issued','sold','damaged','expired','adjustment','return')),
  quantity numeric(14,3) not null check (quantity <> 0),
  unit_cost numeric(12,2) not null default 0,
  reference text,
  notes text,
  user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_tx_business_date on stock_transactions (business_id, created_at desc);
create index if not exists idx_tx_product on stock_transactions (product_id, created_at desc);

create or replace function prevent_transaction_mutation() returns trigger as $$
begin
  -- Deleting a user clears user_id through the foreign key. Allow only that
  -- single field to change from a value to null; every other edit is blocked.
  if tg_op = 'UPDATE'
     and old.user_id is not null and new.user_id is null
     and new.id = old.id
     and new.business_id = old.business_id
     and new.product_id = old.product_id
     and new.batch_id is not distinct from old.batch_id
     and new.type = old.type
     and new.quantity = old.quantity
     and new.unit_cost = old.unit_cost
     and new.reference is not distinct from old.reference
     and new.notes is not distinct from old.notes
     and new.created_at = old.created_at then
    return new;
  end if;
  raise exception 'stock_transactions is immutable';
end;
$$ language plpgsql;

drop trigger if exists trg_tx_immutable_update on stock_transactions;
create trigger trg_tx_immutable_update before update on stock_transactions
  for each row execute function prevent_transaction_mutation();
drop trigger if exists trg_tx_immutable_delete on stock_transactions;
create trigger trg_tx_immutable_delete before delete on stock_transactions
  for each row execute function prevent_transaction_mutation();

-- ============ alerts ============
create table if not exists stock_alerts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  product_id uuid references products(id) on delete cascade,
  batch_id uuid references inventory_batches(id) on delete cascade,
  type text not null check (type in ('low_stock','expiring','expired')),
  severity text not null default 'warning' check (severity in ('info','warning','critical')),
  dedupe_key text not null,
  threshold_days integer,
  message text,
  status text not null default 'open' check (status in ('open','acknowledged','resolved')),
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index if not exists uq_alert_dedupe on stock_alerts (business_id, dedupe_key);
create index if not exists idx_alert_open on stock_alerts (business_id, status, type);

-- ============ purchasing ============
create table if not exists purchase_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  supplier_id uuid references suppliers(id) on delete set null,
  reference text not null,
  status text not null default 'draft' check (status in ('draft','pending_approval','approved','received','cancelled')),
  notes text,
  expected_at date,
  total_amount numeric(14,2) not null default 0,
  created_by uuid references users(id) on delete set null,
  approved_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_po_business on purchase_orders (business_id, status);

create table if not exists purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references purchase_orders(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost numeric(12,2) not null default 0
);

-- ============ notifications ============
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  channel text not null check (channel in ('in_app','email','whatsapp')),
  category text not null default 'system',
  title text not null,
  body text not null,
  status text not null default 'pending' check (status in ('pending','sent','failed','read')),
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_notif_business on notifications (business_id, created_at desc);

create table if not exists notification_preferences (
  business_id uuid primary key references businesses(id) on delete cascade,
  low_stock_email boolean not null default true,
  expiry_email boolean not null default true,
  report_email boolean not null default true,
  whatsapp_enabled boolean not null default false,
  whatsapp_number text,
  expiry_alert_days integer[] not null default '{30,14,7,3,0}',
  daily_summary boolean not null default true,
  weekly_report boolean not null default true,
  monthly_report boolean not null default true,
  report_time text not null default '08:00',
  updated_at timestamptz not null default now()
);

-- ============ billing ============
create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  monthly_price numeric(12,2) not null,
  annual_price numeric(12,2) not null,
  currency text not null default 'USD',
  product_limit integer not null,
  staff_limit integer not null default 1,
  features jsonb not null default '[]',
  ai_enabled boolean not null default false,
  whatsapp_enabled boolean not null default false,
  advanced_analytics boolean not null default false,
  team_chat_enabled boolean not null default false,
  trial_days integer not null default 14,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Paddle customers, mirrored from customer.created / customer.updated.
-- Keyed by the Paddle customer id, so a replayed delivery upserts and never
-- inserts a second row. business_id is filled from custom_data when present.
create table if not exists customers (
  customer_id text primary key,
  email text not null default '',
  business_id uuid references businesses(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_customers_business on customers (business_id);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  plan_id uuid not null references plans(id),
  status text not null default 'trialing' check (status in ('trialing','active','past_due','canceled','incomplete','paused')),
  billing_interval text not null default 'month' check (billing_interval in ('month','year')),
  provider text not null default 'internal',
  provider_customer_id text,
  provider_subscription_id text,
  trial_ends_at timestamptz,
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists uq_sub_business on subscriptions (business_id);
create index if not exists idx_sub_provider on subscriptions (provider_subscription_id);

create table if not exists payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  type text not null,
  payload jsonb not null,
  status text not null default 'processed' check (status in ('processed','failed','ignored')),
  error text,
  created_at timestamptz not null default now(),
  unique (provider, event_id)
);

create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  subscription_id uuid references subscriptions(id) on delete set null,
  provider_invoice_id text,
  number text not null,
  amount numeric(12,2) not null,
  subtotal numeric(12,2),
  vat_amount numeric(12,2) not null default 0,
  vat_rate numeric(5,2) not null default 0,
  currency text not null default 'USD',
  status text not null default 'paid' check (status in ('paid','open','failed','void')),
  period_start timestamptz,
  period_end timestamptz,
  issued_at timestamptz not null default now(),
  metadata jsonb not null default '{}'
);
create index if not exists idx_invoice_business on invoices (business_id, issued_at desc);

-- additive columns for databases created before VAT support
alter table businesses drop column if exists vat_rate;
alter table businesses add column if not exists tax_number text;
alter table invoices add column if not exists subtotal numeric(12,2);
alter table invoices add column if not exists vat_amount numeric(12,2) not null default 0;
alter table plans add column if not exists team_chat_enabled boolean not null default false;
alter table invoices add column if not exists vat_rate numeric(5,2) not null default 0;
alter table users add column if not exists suspended_at timestamptz;


-- ============ reports / AI ============
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  type text not null check (type in ('daily','weekly','monthly','custom')),
  period_start timestamptz not null,
  period_end timestamptz not null,
  payload jsonb not null default '{}',
  status text not null default 'generated' check (status in ('generated','sent','failed')),
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_reports_business on reports (business_id, created_at desc);

create table if not exists ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  prompt text not null,
  response_summary text,
  tools_used jsonb not null default '[]',
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  model text,
  status text not null default 'ok' check (status in ('ok','error','blocked')),
  error text,
  duration_ms integer,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_business on ai_usage_logs (business_id, created_at desc);

-- ============ support ============
create table if not exists support_tickets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references businesses(id) on delete cascade,
  created_by uuid references users(id) on delete set null,
  subject text not null,
  category text not null default 'general',
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','in_progress','waiting_customer','resolved','closed')),
  channel text not null default 'app',
  escalated boolean not null default false,
  assigned_to uuid references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_tickets_business on support_tickets (business_id, created_at desc);

create table if not exists support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references support_tickets(id) on delete cascade,
  author_type text not null check (author_type in ('customer','staff','ai','system')),
  author_id uuid references users(id),
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_ticket on support_messages (ticket_id, created_at);

create table if not exists invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  email text not null,
  role text not null default 'staff' check (role in ('owner','staff')),
  token text not null unique,
  invited_by uuid references users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create index if not exists idx_invites_business on invites (business_id, status);

create table if not exists faq_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  question text not null,
  answer text not null,
  category text not null default 'general',
  is_public boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ============ ops ============
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references businesses(id) on delete set null,
  actor_id uuid references users(id) on delete set null,
  actor_email text,
  action text not null,
  entity text,
  entity_id text,
  metadata jsonb not null default '{}',
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_business on audit_logs (business_id, created_at desc);

create table if not exists automation_jobs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  run_key text not null,
  business_id uuid references businesses(id) on delete cascade,
  status text not null default 'running' check (status in ('running','success','failed','skipped')),
  attempts integer not null default 1,
  stats jsonb not null default '{}',
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (name, run_key)
);
create index if not exists idx_jobs_name on automation_jobs (name, started_at desc);

create table if not exists app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- one-time backfill: Professional and Enterprise plans get team chat on old databases
with marker as (
  insert into app_settings (key, value) values ('team_chat_backfill', 'true'::jsonb)
  on conflict (key) do nothing
  returning key
)
update plans set team_chat_enabled = true
where code in ('professional', 'enterprise') and exists (select 1 from marker);


create table if not exists rate_limits (
  key text primary key,
  count integer not null default 0,
  window_start timestamptz not null default now()
);

-- ============ automations ============
create table if not exists automation_rules (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  kind text not null,
  enabled boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists uq_automation_rule on automation_rules (business_id, kind);

create table if not exists automation_findings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  kind text not null,
  severity text not null default 'warning' check (severity in ('info','warning','critical')),
  dedupe_key text not null,
  title text not null,
  detail text,
  suggestion text,
  product_id uuid references products(id) on delete cascade,
  purchase_order_id uuid references purchase_orders(id) on delete set null,
  value_at_risk numeric(14,2) not null default 0,
  status text not null default 'open' check (status in ('open','done','dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index if not exists uq_automation_finding on automation_findings (business_id, dedupe_key);
create index if not exists idx_automation_finding_open on automation_findings (business_id, status, created_at desc);

-- ============ team chat ============
create table if not exists team_messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  author_id uuid references users(id) on delete set null,
  author_name text not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists idx_team_message_room on team_messages (business_id, created_at desc);

-- ============ custom plan quotes ============
create table if not exists plan_quotes (
  id uuid primary key default gen_random_uuid(),
  contact_name text not null,
  email text not null,
  business_name text,
  products integer not null check (products > 0),
  seats integer not null default 1 check (seats > 0),
  months integer not null check (months > 0),
  features jsonb not null default '[]'::jsonb,
  monthly numeric(12,2) not null,
  total numeric(12,2) not null,
  message text,
  status text not null default 'new' check (status in ('new','contacted','closed')),
  created_at timestamptz not null default now()
);
create index if not exists idx_plan_quotes_created on plan_quotes (status, created_at desc);
