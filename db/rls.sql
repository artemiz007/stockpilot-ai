-- ===========================================================================
-- StockPilot AI — Row Level Security for hosted Postgres (Supabase)
-- ===========================================================================
-- Apply AFTER db/schema.sql. The application performs its own server-side
-- authorization (every query is scoped by the session's business id), and these
-- policies provide defence in depth for any client that talks to Postgres with
-- the anon/authenticated key.
--
-- Mapping: this app stores accounts in `users`. Supabase Auth stores them in
-- auth.users. `app_user_id()` resolves the current Supabase user to this app's
-- user row by email. If you run the app's own auth against Supabase Postgres,
-- the service role is used by the server and RLS is bypassed there — the app is
-- still tenant-scoped by code.
-- ===========================================================================

create or replace function app_user_id() returns uuid as $$
  select id from public.users where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) limit 1;
$$ language sql stable;

create or replace function is_business_member(target_business uuid) returns boolean as $$
  select exists (
    select 1 from business_members m
    where m.business_id = target_business
      and m.user_id = app_user_id()
      and m.status = 'active'
  );
$$ language sql stable security definer;

create or replace function is_business_owner(target_business uuid) returns boolean as $$
  select exists (
    select 1 from business_members m
    where m.business_id = target_business
      and m.user_id = app_user_id()
      and m.role = 'owner'
      and m.status = 'active'
  );
$$ language sql stable security definer;

-- Enable RLS everywhere.
alter table users enable row level security;
alter table businesses enable row level security;
alter table business_members enable row level security;
alter table product_categories enable row level security;
alter table suppliers enable row level security;
alter table products enable row level security;
alter table inventory_batches enable row level security;
alter table stock_transactions enable row level security;
alter table stock_alerts enable row level security;
alter table purchase_orders enable row level security;
alter table purchase_order_items enable row level security;
alter table notifications enable row level security;
alter table notification_preferences enable row level security;
alter table subscriptions enable row level security;
alter table invoices enable row level security;
alter table reports enable row level security;
alter table ai_usage_logs enable row level security;
alter table support_tickets enable row level security;
alter table support_messages enable row level security;
alter table audit_logs enable row level security;
alter table automation_jobs enable row level security;
alter table invites enable row level security;
alter table payment_events enable row level security;
alter table sessions enable row level security;
alter table plans enable row level security;
alter table faq_articles enable row level security;
alter table app_settings enable row level security;
alter table automation_rules enable row level security;
alter table automation_findings enable row level security;
alter table team_messages enable row level security;
alter table plan_quotes enable row level security;
alter table customers enable row level security;
alter table rate_limits enable row level security;

-- ---- identity -------------------------------------------------------------
drop policy if exists users_self on users;
create policy users_self on users for select using (id = app_user_id());
drop policy if exists users_self_update on users;
create policy users_self_update on users for update using (id = app_user_id()) with check (id = app_user_id());

drop policy if exists sessions_self on sessions;
create policy sessions_self on sessions for all using (user_id = app_user_id()) with check (user_id = app_user_id());

-- ---- tenant tables (member read, member write; destructive ops owner only) --
drop policy if exists businesses_member on businesses;
create policy businesses_member on businesses for select using (is_business_member(id));
drop policy if exists businesses_owner_update on businesses;
create policy businesses_owner_update on businesses for update using (is_business_owner(id)) with check (is_business_owner(id));

drop policy if exists members_read on business_members;
create policy members_read on business_members for select using (is_business_member(business_id));
drop policy if exists members_owner_write on business_members;
create policy members_owner_write on business_members for insert with check (is_business_owner(business_id));
drop policy if exists members_owner_update on business_members;
create policy members_owner_update on business_members for update using (is_business_owner(business_id));
drop policy if exists members_owner_delete on business_members;
create policy members_owner_delete on business_members for delete using (is_business_owner(business_id));

do $$
declare t text;
begin
  foreach t in array array[
    'product_categories','suppliers','products','inventory_batches','stock_transactions','stock_alerts',
    'purchase_orders','notifications','notification_preferences','subscriptions','invoices','reports',
    'ai_usage_logs','audit_logs','automation_jobs','invites','automation_rules','automation_findings','team_messages'
  ] loop
    execute format('drop policy if exists %I_member_select on %I', t, t);
    execute format('create policy %I_member_select on %I for select using (is_business_member(business_id))', t, t);
    execute format('drop policy if exists %I_member_insert on %I', t, t);
    execute format('create policy %I_member_insert on %I for insert with check (is_business_member(business_id))', t, t);
    execute format('drop policy if exists %I_member_update on %I', t, t);
    execute format('create policy %I_member_update on %I for update using (is_business_member(business_id)) with check (is_business_member(business_id))', t, t);
    execute format('drop policy if exists %I_owner_delete on %I', t, t);
    execute format('create policy %I_owner_delete on %I for delete using (is_business_owner(business_id))', t, t);
  end loop;
end $$;

-- Purchase order items inherit their parent's tenant.
drop policy if exists po_items_select on purchase_order_items;
create policy po_items_select on purchase_order_items for select using (
  exists (select 1 from purchase_orders po where po.id = purchase_order_id and is_business_member(po.business_id))
);
drop policy if exists po_items_write on purchase_order_items;
create policy po_items_write on purchase_order_items for all using (
  exists (select 1 from purchase_orders po where po.id = purchase_order_id and is_business_member(po.business_id))
) with check (
  exists (select 1 from purchase_orders po where po.id = purchase_order_id and is_business_member(po.business_id))
);

-- Support tickets: members see their business's tickets; anonymous website
-- enquiries (business_id is null) are only visible to the service role.
drop policy if exists tickets_member on support_tickets;
create policy tickets_member on support_tickets for select using (
  business_id is not null and is_business_member(business_id)
);
drop policy if exists tickets_member_write on support_tickets;
create policy tickets_member_write on support_tickets for insert with check (
  business_id is not null and is_business_member(business_id)
);
drop policy if exists ticket_messages_member on support_messages;
create policy ticket_messages_member on support_messages for select using (
  exists (select 1 from support_tickets t where t.id = ticket_id and t.business_id is not null and is_business_member(t.business_id))
);
drop policy if exists ticket_messages_insert on support_messages;
create policy ticket_messages_insert on support_messages for insert with check (
  exists (select 1 from support_tickets t where t.id = ticket_id and t.business_id is not null and is_business_member(t.business_id))
);

-- ---- public read-only reference data --------------------------------------
drop policy if exists plans_public_read on plans;
create policy plans_public_read on plans for select using (is_active = true);
drop policy if exists faq_public_read on faq_articles;
create policy faq_public_read on faq_articles for select using (is_public = true);

-- plan_quotes, customers and rate_limits are service-role only: no tenant policy on purpose.
-- payment_events and app_settings are intentionally NOT readable by tenants;
-- only the service role (server) touches them.

-- ===========================================================================
-- Verification queries — run after applying:
--   set role authenticated; set request.jwt.claims = '{"email":"owner@a.com"}';
--   select * from products;   -- must only return that business's rows
-- ===========================================================================
