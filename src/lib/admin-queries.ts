import "server-only";
import { sql, sqlOne } from "@/lib/db";

export async function platformOverview() {
  const [counts] = await sql<any>(
    `select
       (select count(*) from businesses where deleted_at is null)::int as businesses,
       (select count(*) from businesses where deleted_at is null and status='suspended')::int as suspended,
       (select count(*) from businesses where deleted_at is null and created_at >= now() - interval '30 days')::int as new_30d,
       (select count(*) from subscriptions where status='active')::int as active,
       (select count(*) from subscriptions where status='trialing' and (trial_ends_at is null or trial_ends_at > now()))::int as trialing,
       (select count(*) from subscriptions where status='past_due')::int as past_due,
       (select count(*) from subscriptions where status in ('canceled'))::int as canceled,
       (select count(*) from users)::int as users,
       (select count(*) from products where deleted_at is null)::int as products,
       (select count(*) from stock_transactions)::int as transactions`,
  );

  const [mrr] = await sql<any>(
    `select
       coalesce(sum(case when s.status in ('active','past_due') then
         case when s.billing_interval='year' then p.annual_price/12 else p.monthly_price end
         else 0 end),0)::text as mrr,
       coalesce(sum(case when s.status in ('active','past_due') then
         case when s.billing_interval='year' then p.annual_price else p.monthly_price end
         else 0 end),0)::text as annualized,
       (select currency from plans order by sort_order limit 1) as currency
     from subscriptions s join plans p on p.id=s.plan_id`,
  );

  const distribution = await sql<any>(
    `select p.code, p.name, count(s.id)::int as subscribers
     from plans p left join subscriptions s on s.plan_id=p.id and s.status in ('active','trialing','past_due')
     group by p.code, p.name, p.sort_order order by p.sort_order`,
  );

  const [failures] = await sql<any>(
    `select
       (select count(*) from automation_jobs where status='failed' and started_at >= now() - interval '7 days')::int as failed_jobs,
       (select count(*) from payment_events where status='failed' and created_at >= now() - interval '30 days')::int as failed_payments,
       (select count(*) from notifications where status='failed' and created_at >= now() - interval '7 days')::int as failed_notifications,
       (select count(*) from support_tickets where status in ('open','in_progress') and business_id is not null)::int as open_tickets`,
  );

  const churn = await sql<any>(
    `select count(*)::int as canceled_30d from subscriptions where canceled_at >= now() - interval '30 days'`,
  );

  const activeCount = Number(counts?.active ?? 0) + Number(counts?.trialing ?? 0);
  const churnRate = activeCount > 0 ? (Number(churn[0]?.canceled_30d ?? 0) / activeCount) * 100 : 0;

  return {
    businesses: Number(counts?.businesses ?? 0),
    suspended: Number(counts?.suspended ?? 0),
    new30d: Number(counts?.new_30d ?? 0),
    active: Number(counts?.active ?? 0),
    trialing: Number(counts?.trialing ?? 0),
    pastDue: Number(counts?.past_due ?? 0),
    canceled: Number(counts?.canceled ?? 0),
    users: Number(counts?.users ?? 0),
    products: Number(counts?.products ?? 0),
    transactions: Number(counts?.transactions ?? 0),
    mrr: Number(mrr?.mrr ?? 0),
    annualized: Number(mrr?.annualized ?? 0),
    billingCurrency: String(mrr?.currency || "USD"),
    distribution,
    failures,
    churnRate,
  };
}

export async function customerList() {
  const rows = await sql<any>(
    `select b.id, b.name, b.category, b.status, b.created_at, b.currency, b.timezone,
            u.email as owner_email, u.full_name as owner_name,
            p.code as plan_code, p.name as plan_name, s.status as subscription_status, s.billing_interval,
            s.trial_ends_at, s.current_period_end, s.cancel_at_period_end,
            (select count(*) from products pr where pr.business_id=b.id and pr.deleted_at is null)::int as products,
            (select count(*) from business_members m where m.business_id=b.id and m.status='active')::int as members
     from businesses b
     left join business_members m2 on m2.business_id=b.id and m2.role='owner'
     left join users u on u.id=m2.user_id
     left join subscriptions s on s.business_id=b.id
     left join plans p on p.id=s.plan_id
     where b.deleted_at is null
     order by b.created_at desc limit 300`,
  );
  return rows;
}

export async function subscriptionList() {
  return sql<any>(
    `select s.*, b.name as business_name, b.status as business_status, p.code as plan_code, p.name as plan_name,
            p.monthly_price, p.annual_price, p.currency
     from subscriptions s join businesses b on b.id=s.business_id join plans p on p.id=s.plan_id
     where b.deleted_at is null order by s.updated_at desc limit 300`,
  );
}

export async function revenueMetrics() {
  const invoices = await sql<any>(
    `select to_char(date_trunc('month', issued_at), 'Mon YYYY') as month,
            date_trunc('month', issued_at) as bucket,
            coalesce(sum(amount) filter (where status='paid'),0)::text as paid,
            coalesce(sum(amount) filter (where status='failed'),0)::text as failed,
            count(*)::int as invoices
     from invoices where issued_at >= now() - interval '12 months'
     group by 1,2 order by 2 asc`,
  );
  const [totals] = await sql<any>(
    `select coalesce(sum(amount) filter (where status='paid'),0)::text as collected,
            coalesce(sum(amount) filter (where status in ('failed','open')),0)::text as outstanding,
            count(*)::int as invoices,
            (select currency from plans order by sort_order limit 1) as currency
     from invoices`,
  );
  const failedPayments = await sql<any>(
    `select event_id, type, created_at, status, error from payment_events
     where status in ('failed') or type='invoice.payment_failed' order by created_at desc limit 20`,
  );
  const recentInvoices = await sql<any>(
    `select i.number, i.amount, i.currency, i.status, i.issued_at, b.name as business_name
     from invoices i join businesses b on b.id=i.business_id order by i.issued_at desc limit 20`,
  );
  return {
    invoices: invoices.map((r) => ({ month: r.month, paid: Number(r.paid), failed: Number(r.failed), invoices: Number(r.invoices) })),
    collected: Number(totals?.collected ?? 0),
    outstanding: Number(totals?.outstanding ?? 0),
    invoiceCount: Number(totals?.invoices ?? 0),
    currency: String(totals?.currency || "USD"),
    failedPayments,
    recentInvoices: recentInvoices.map((r) => ({ ...r, amount: Number(r.amount) })),
  };
}

export async function adminTicketList() {
  return sql<any>(
    `select t.*, b.name as business_name, u.email as requester_email
     from support_tickets t left join businesses b on b.id=t.business_id left join users u on u.id=t.created_by
     order by case t.status when 'open' then 0 when 'in_progress' then 1 when 'waiting_customer' then 2 else 3 end,
              t.created_at desc limit 100`,
  );
}

/** Accounts for the admin Users page: access flags, workspaces and last sign-in. */
export async function userList() {
  return sql<any>(
    `select u.id, u.email, u.full_name, u.is_super_admin, u.suspended_at, u.email_verified_at,
            u.last_login_at, u.created_at,
            (select count(*) from business_members m join businesses b on b.id = m.business_id
              where m.user_id = u.id and b.deleted_at is null)::int as workspaces
     from users u
     order by u.is_super_admin desc, u.created_at desc
     limit 500`,
  );
}

export async function systemHealthRow() {
  return sqlOne<any>(`select value from app_settings where key='system_health'`);
}
