import "server-only";
import { sql, sqlOne, execute } from "@/lib/db";
import { dailyRunKey, localDateParts, monthlyRunKey, weeklyRunKey } from "@/lib/domain";
import { runExpiryScan } from "@/lib/inventory";
import { runAutomations } from "@/lib/automations";
import { generateReport } from "@/lib/reports";
import { notifyOwner } from "@/lib/notifications";
import { audit } from "@/lib/audit";

export type JobName =
  | "expiry_scan"
  | "low_stock_scan"
  | "alert_digest"
  | "automations"
  | "daily_report"
  | "weekly_report"
  | "monthly_report"
  | "subscription_renewals"
  | "trial_reminders"
  | "payment_reminders"
  | "cleanup"
  | "system_health";

async function claimJob(name: string, runKey: string, businessId: string | null): Promise<string | null> {
  const rows = await sql<{ id: string }>(
    `insert into automation_jobs (name, run_key, business_id, status)
     values ($1,$2,$3,'running')
     on conflict (name, run_key) do nothing
     returning id`,
    [name, runKey, businessId],
  );
  return rows[0]?.id ?? null;
}

async function executeJob(
  name: JobName,
  runKey: string,
  businessId: string | null,
  handler: () => Promise<Record<string, unknown>>,
): Promise<{ status: "success" | "failed" | "skipped"; stats?: Record<string, unknown>; error?: string }> {
  const jobId = await claimJob(name, runKey, businessId);
  if (!jobId) {
    return { status: "skipped" };
  }
  const started = Date.now();
  let lastError = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const stats = await handler();
      await execute(
        `update automation_jobs set status='success', stats=$2, finished_at=now(), attempts=$3 where id=$1`,
        [jobId, JSON.stringify({ ...stats, durationMs: Date.now() - started }), attempt],
      );
      return { status: "success", stats };
    } catch (error: any) {
      lastError = String(error?.message ?? error);
      if (attempt < 3) await new Promise((r) => setTimeout(r, 250 * attempt));
    }
  }
  await execute(
    `update automation_jobs set status='failed', error=$2, finished_at=now(), attempts=3 where id=$1`,
    [jobId, lastError.slice(0, 900)],
  );
  console.error(`[automation] ${name} failed: ${lastError}`);
  return { status: "failed", error: lastError };
}

/** Run one scheduled job across every active business (or just one). */
export async function runScheduledJob(
  name: JobName,
  options: { businessId?: string; now?: Date } = {},
): Promise<{ results: { businessId: string; status: string; error?: string }[] }> {
  const now = options.now ?? new Date();
  const businesses = options.businessId
    ? await sql<any>(`select id, name, timezone, currency from businesses where id=$1 and deleted_at is null`, [options.businessId])
    : await sql<any>(`select id, name, timezone, currency from businesses where deleted_at is null and status in ('active','suspended')`);

  const results: { businessId: string; status: string; error?: string }[] = [];

  for (const business of businesses) {
    const tz = business.timezone || "Asia/Dubai";
    const local = localDateParts(now, tz);
    try {
      if (name === "expiry_scan") {
        const res = await executeJob(name, dailyRunKey(name, now, tz), business.id, async () => {
          const scan = await runExpiryScan(business.id, now);
          if (scan.created.length > 0) {
            const lines = scan.created.slice(0, 15).map((c) => `• ${c.title} — ${c.body}`);
            await notifyOwner(business.id, {
              category: "expiry",
              title: `${scan.created.length} expiry alert(s) for ${business.name}`,
              body: `${scan.created.length} new expiry alert(s) need attention:\n\n${lines.join("\n")}\n\nOpen StockPilot AI → Expiry to review.`,
            });
          }
          return { expired: scan.expired, expiring: scan.expiring, notifications: scan.created.length };
        });
        results.push({ businessId: business.id, ...res });
      } else if (name === "low_stock_scan") {
        const res = await executeJob(name, dailyRunKey(name, now, tz), business.id, async () => {
          const rows = await sql<any>(
            `select p.id, p.name, p.sku, p.current_quantity, p.min_stock, p.unit from products p
             where p.business_id=$1 and p.deleted_at is null and p.status='active' and p.min_stock > 0
               and p.current_quantity <= p.min_stock`,
            [business.id],
          );
          let created = 0;
          for (const p of rows) {
            const alert = await sql<{ id: string }>(
              `insert into stock_alerts (business_id, product_id, type, severity, dedupe_key, message, status)
               values ($1,$2,'low_stock','warning',$3,$4,'open')
               on conflict (business_id, dedupe_key) do nothing returning id`,
              [
                business.id,
                p.id,
                `low_stock:${p.id}`,
                `${p.name} (${p.sku}) is at ${Number(p.current_quantity)} ${p.unit} — minimum is ${Number(p.min_stock)}.`,
              ],
            );
            if (alert.length) created++;
          }
          if (created > 0) {
            await notifyOwner(business.id, {
              category: "low_stock",
              title: `${created} product(s) need reordering`,
              body: `${created} product(s) reached their minimum stock level. Open StockPilot AI → Low stock for suggested reorder quantities.`,
            });
          }
          return { checked: rows.length, alerts: created };
        });
        results.push({ businessId: business.id, ...res });
      } else if (name === "automations") {
        try {
          const run = await runAutomations(business.id, { now });
          results.push({ businessId: business.id, status: run.actions > 0 ? "success" : "skipped" });
        } catch (error: any) {
          results.push({ businessId: business.id, status: "failed", error: String(error?.message ?? error) });
        }
      } else if (name === "alert_digest") {
        const res = await executeJob(name, dailyRunKey(name, now, tz), business.id, async () => {
          const rows = await sql<any>(
            `select type, severity, message from stock_alerts where business_id=$1 and status='open' order by created_at desc limit 50`,
            [business.id],
          );
          if (rows.length === 0) return { alerts: 0, sent: false };
          const NL = String.fromCharCode(10);
          const lines = rows.map((a) => "• [" + a.severity + "] " + a.message).join(NL);
          await notifyOwner(business.id, {
            category: "system",
            title: "Daily alert digest — " + rows.length + " open alert(s)",
            body: "You have " + rows.length + " open alert(s) in StockPilot AI:" + NL + NL + lines + NL + NL + "Open the dashboard to review and resolve them.",
          });
          return { alerts: rows.length, sent: true };
        });
        results.push({ businessId: business.id, ...res });
      } else if (name === "daily_report" || name === "weekly_report" || name === "monthly_report") {
        const prefs = await sqlOne<any>(`select * from notification_preferences where business_id=$1`, [business.id]);
        const enabled =
          name === "daily_report" ? prefs?.daily_summary !== false : name === "weekly_report" ? prefs?.weekly_report !== false : prefs?.monthly_report !== false;
        const reportTime = (prefs?.report_time || "08:00").split(":").map(Number);
        const dueTime = local.hour > reportTime[0] || (local.hour === reportTime[0] && local.minute >= (reportTime[1] || 0));
        const intervalKey =
          name === "daily_report" ? dailyRunKey(name, now, tz) : name === "weekly_report" ? weeklyRunKey(name, now, tz) : monthlyRunKey(name, now, tz);
        const dayOk = name === "weekly_report" ? local.day <= 7 : name === "monthly_report" ? local.day === 1 : true;

        if (!enabled || !dueTime || !dayOk) {
          results.push({ businessId: business.id, status: "skipped" });
          continue;
        }
        const res = await executeJob(name, intervalKey, business.id, async () => {
          const type = name === "daily_report" ? "daily" : name === "weekly_report" ? "weekly" : "monthly";
          const report = await generateReport(business.id, type as any, { deliver: true });
          return { reportId: report.id, delivery: report.delivery };
        });
        results.push({ businessId: business.id, ...res });
      } else if (name === "trial_reminders") {
        const res = await executeJob(name, dailyRunKey(name, now, tz), business.id, async () => {
          const sub = await sqlOne<any>(
            `select s.*, p.name as plan_name from subscriptions s join plans p on p.id=s.plan_id where s.business_id=$1`,
            [business.id],
          );
          if (!sub || sub.status !== "trialing" || !sub.trial_ends_at) return { reminders: 0 };
          const daysLeft = Math.ceil((new Date(sub.trial_ends_at).getTime() - now.getTime()) / 86_400_000);
          if (daysLeft > 3 || daysLeft < 0) return { reminders: 0, daysLeft };
          await notifyOwner(business.id, {
            category: "system",
            title: daysLeft <= 0 ? "Your trial has ended" : `Your trial ends in ${daysLeft} day(s)`,
            body:
              daysLeft <= 0
                ? `Your StockPilot AI trial has ended. Your data remains readable — choose a plan in Billing to restore full access, AI assistant and WhatsApp alerts.`
                : `Your ${sub.plan_name} trial ends in ${daysLeft} day(s). Add a payment method in Billing to keep automation running without interruption.`,
          });
          return { reminders: 1, daysLeft };
        });
        results.push({ businessId: business.id, ...res });
      } else if (name === "subscription_renewals") {
        const res = await executeJob(name, dailyRunKey(name, now, tz), business.id, async () => {
          const sub = await sqlOne<any>(`select * from subscriptions where business_id=$1`, [business.id]);
          if (!sub) return { action: "none" };
          if (sub.status === "active" && sub.current_period_end && new Date(sub.current_period_end) < now && sub.provider === "internal") {
            // internal plans roll forward automatically; card-backed plans rely on Stripe invoices
            const end = new Date(sub.current_period_end);
            const next = new Date(end);
            if (sub.billing_interval === "year") next.setFullYear(next.getFullYear() + 1);
            else next.setMonth(next.getMonth() + 1);
            while (next < now) {
              if (sub.billing_interval === "year") next.setFullYear(next.getFullYear() + 1);
              else next.setMonth(next.getMonth() + 1);
            }
            await execute(`update subscriptions set current_period_start=$2, current_period_end=$3, updated_at=now() where id=$1`, [
              sub.id,
              end.toISOString(),
              next.toISOString(),
            ]);
            return { action: "renewed_internal", nextPeriodEnd: next.toISOString() };
          }
          if (sub.status === "active" && sub.provider === "stripe" && sub.current_period_end && new Date(sub.current_period_end) < now) {
            await execute(`update subscriptions set status='past_due', updated_at=now() where id=$1`, [sub.id]);
            return { action: "marked_past_due" };
          }
          return { action: "none" };
        });
        results.push({ businessId: business.id, ...res });
      } else if (name === "payment_reminders") {
        const res = await executeJob(name, dailyRunKey(name, now, tz), business.id, async () => {
          const sub = await sqlOne<any>(`select * from subscriptions where business_id=$1`, [business.id]);
          if (!sub || sub.status !== "past_due") return { notified: 0 };
          await notifyOwner(business.id, {
            category: "system",
            title: "Payment outstanding",
            body: "We could not renew your StockPilot AI subscription. Update your payment method in Billing — your inventory data stays safe and readable.",
          });
          return { notified: 1 };
        });
        results.push({ businessId: business.id, ...res });
      } else if (name === "system_health") {
        results.push({ businessId: business.id, status: "skipped" });
      } else if (name === "cleanup") {
        results.push({ businessId: business.id, status: "skipped" });
      } else {
        results.push({ businessId: business.id, status: "skipped" });
      }
    } catch (error: any) {
      results.push({ businessId: business.id, status: "failed", error: String(error?.message ?? error) });
    }
  }

  // global jobs
  if (name === "cleanup") {
    const res = await executeJob("cleanup", dailyRunKey("cleanup", now, "UTC"), null, async () => {
      const sessions = await execute(`delete from sessions where expires_at < now()`);
      const notifications = await execute(`delete from notifications where created_at < now() - interval '90 days' and status <> 'pending'`);
      const rateLimits = await execute(`delete from rate_limits where window_start < now() - interval '1 day'`);
      const jobs = await execute(`delete from automation_jobs where started_at < now() - interval '30 days'`);
      return { sessions, notifications, rateLimits, jobs };
    });
    if (res.status !== "skipped") results.push({ businessId: "global", ...res });
  }

  if (name === "system_health") {
    const res = await executeJob("system_health", dailyRunKey("system_health", now, "UTC"), null, async () => {
      const [health] = await sql<any>(
        `select
           (select count(*) from businesses where deleted_at is null)::int as businesses,
           (select count(*) from stock_transactions where created_at >= now() - interval '1 day')::int as tx_24h,
           (select count(*) from automation_jobs where status='failed' and started_at >= now() - interval '2 days')::int as failed_jobs,
           (select count(*) from notifications where status='failed' and created_at >= now() - interval '1 day')::int as failed_notifications,
           (select count(*) from ai_usage_logs where status='error' and created_at >= now() - interval '1 day')::int as ai_errors`,
      );
      await execute(`insert into app_settings (key, value) values ('system_health', $1) on conflict (key) do update set value=$1, updated_at=now()`, [
        JSON.stringify({ checkedAt: now.toISOString(), ...health }),
      ]);
      return health;
    });
    if (res.status !== "skipped") results.push({ businessId: "global", ...res });
  }

  return { results };
}

export const SCHEDULED_JOBS: JobName[] = [
  "expiry_scan",
  "low_stock_scan",
  "automations",
  "alert_digest",
  "daily_report",
  "weekly_report",
  "monthly_report",
  "subscription_renewals",
  "trial_reminders",
  "payment_reminders",
  "cleanup",
  "system_health",
];

/** Readable names for the scheduled-jobs page. */
export const JOB_LABELS: Record<JobName, string> = {
  expiry_scan: "Expiry scan",
  low_stock_scan: "Low stock scan",
  automations: "Custom automations",
  alert_digest: "Daily alert digest",
  daily_report: "Daily report",
  weekly_report: "Weekly report",
  monthly_report: "Monthly report",
  subscription_renewals: "Subscription renewals",
  trial_reminders: "Trial reminders",
  payment_reminders: "Payment reminders",
  cleanup: "Cleanup",
  system_health: "System health",
};

export function jobLabel(name: string) {
  return JOB_LABELS[name as JobName] ?? name;
}

/** Entry point for the cron endpoint: runs every job once (each job self-deduplicates). */
export async function runAllScheduled(now = new Date()) {
  const summary: Record<string, unknown> = {};
  for (const job of SCHEDULED_JOBS) {
    summary[job] = (await runScheduledJob(job, { now })).results;
  }
  await audit({ action: "automation.cron_run", metadata: { at: now.toISOString() } });
  return summary;
}

export async function jobHistory(limit = 50) {
  return sql<any>(
    `select j.*, b.name as business_name from automation_jobs j left join businesses b on b.id=j.business_id
     order by j.started_at desc limit $1`,
    [limit],
  );
}

export async function failedJobCount(): Promise<number> {
  const row = await sqlOne<{ count: string }>(
    `select count(*)::text as count from automation_jobs where status='failed' and started_at >= now() - interval '7 days'`,
  );
  return Number(row?.count ?? 0);
}
