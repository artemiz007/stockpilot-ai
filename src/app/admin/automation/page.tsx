import { jobHistory, jobLabel, SCHEDULED_JOBS } from "@/lib/automation";
import { runAutomationAction } from "@/app/actions/admin";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR, EmptyState } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Admin · Scheduled jobs" };
export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = { success: "Success", failed: "Failed", skipped: "Skipped" };
function statusLabel(status: string) {
  return STATUS_LABELS[status] ?? status.charAt(0).toUpperCase() + status.slice(1);
}

function count(n: number, one: string, many = `${one}s`) {
  const value = Number(n) || 0;
  return `${value} ${value === 1 ? one : many}`;
}

function deliveryText(delivery: unknown) {
  if (!Array.isArray(delivery) || delivery.length === 0) return "not sent";
  const sent = delivery.filter((d) => String(d).endsWith(":sent"));
  if (sent.length === 0) return "sending failed";
  const channels = sent.map((d) => {
    const channel = String(d).split(":")[0];
    return channel === "in_app" ? "in the app" : channel === "email" ? "by email" : channel === "whatsapp" ? "by WhatsApp" : channel;
  });
  return `sent ${channels.join(" and ")}`;
}

/** Turn the stored stats object into a short line a person can read. */
function describeRun(job: { name: string; stats: any; error?: string | null }) {
  if (job.error) return String(job.error);
  const stats = typeof job.stats === "string" ? JSON.parse(job.stats || "{}") : job.stats;
  if (!stats) return "No detail";

  switch (job.name) {
    case "expiry_scan": {
      const parts: string[] = [];
      if (Number(stats.expiring) > 0) parts.push(`${count(stats.expiring, "batch", "batches")} expiring soon`);
      if (Number(stats.expired) > 0) parts.push(`${count(stats.expired, "batch", "batches")} expired`);
      parts.push(Number(stats.notifications) > 0 ? `${count(stats.notifications, "new alert")} sent to the owner` : "no new alerts");
      return parts.join(" · ");
    }
    case "low_stock_scan":
      return Number(stats.alerts) > 0
        ? `${count(stats.alerts, "product")} at minimum stock · ${count(stats.checked, "product")} checked`
        : `all stock above the minimum · ${count(stats.checked, "product")} checked`;
    case "alert_digest":
      return Number(stats.alerts) > 0
        ? `digest of ${count(stats.alerts, "open alert")} ${stats.sent ? "sent" : "not sent"}`
        : "no open alerts, nothing sent";
    case "daily_report":
    case "weekly_report":
    case "monthly_report":
      return `report saved and ${deliveryText(stats.delivery)}`;
    case "trial_reminders":
      return Number(stats.reminders) > 0
        ? `owner reminded · ${count(stats.daysLeft, "day")} left in trial`
        : `nothing to send${typeof stats.daysLeft === "number" ? ` · ${count(stats.daysLeft, "day")} left in trial` : ""}`;
    case "payment_reminders":
      return Number(stats.notified) > 0 ? "owner reminded about the unpaid bill" : "no unpaid subscription";
    case "subscription_renewals":
      if (stats.action === "renewed_internal")
        return `period moved forward to ${new Date(stats.nextPeriodEnd).toISOString().slice(0, 10)}`;
      if (stats.action === "marked_past_due") return "card plan marked past due";
      return "nothing due for renewal";
    case "cleanup":
      return `removed ${count(stats.sessions, "session")} · ${count(stats.notifications, "message")} · ${count(stats.rateLimits, "rate limit")} · ${count(stats.jobs, "job row")}`;
    case "system_health":
      return `${count(stats.businesses, "business", "businesses")} · ${count(stats.tx_24h, "movement")} in 24 h · ${count(stats.failed_jobs, "failed job")} · ${count(stats.failed_notifications, "failed message")} · ${count(stats.ai_errors, "AI error")}`;
    case "automations":
      return stats.actions !== undefined ? `${count(stats.actions, "action")} taken` : "no rule matched";
    default:
      return "No detail";
  }
}

export default async function AdminAutomationPage() {
  const jobs = await jobHistory(80);
  const failed = jobs.filter((j) => j.status === "failed");

  return (
    <div>
      <PageHeader
        title="Scheduled jobs"
        description="Scheduled jobs run for each business. Each job runs once a day, tries three times, and records its result. Run a job here for support or to check it."
        actions={
          <form action={runAutomationAction}>
            <input type="hidden" name="job" value="all" />
            <Button type="submit" size="sm">Run all jobs now</Button>
          </form>
        }
      />

      {failed.length > 0 ? (
        <Card className="mb-4 border-danger/40">
          <CardHeader>
            <CardTitle className="text-danger">
              {failed.length === 1 ? "1 failed run" : `${failed.length} failed runs`} in the last 80
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            {failed.slice(0, 5).map((job) => (
              <p key={job.id} className="text-muted-foreground">
                <span className="font-medium text-foreground">{jobLabel(job.name)}</span> · {job.business_name || "global"} ·{" "}
                {String(job.error || "no error recorded").slice(0, 200)}
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
        <Card>
          <CardHeader><CardTitle>Execution log</CardTitle></CardHeader>
          <CardContent className="p-0">
            {jobs.length === 0 ? (
              <EmptyState title="No runs yet" description="Trigger the scheduler or call /api/cron/all with your CRON_SECRET." />
            ) : (
              <>
                <div className="divide-y divide-border md:hidden">
                  {jobs.map((job) => {
                    const stats = typeof job.stats === "string" ? JSON.parse(job.stats || "{}") : job.stats;
                    return (
                      <div key={job.id} className="px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 text-xs font-medium">{jobLabel(job.name)}</p>
                          <Badge tone={job.status === "success" ? "success" : job.status === "failed" ? "danger" : "muted"}>
                            {statusLabel(job.status)}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{job.business_name || "Global"}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {formatDateTime(job.started_at)} · {stats?.durationMs ? `${stats.durationMs}ms` : "—"}
                        </p>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{describeRun(job)}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="hidden md:block">
                  <Table>
                    <THead>
                      <TR><TH>Job</TH><TH>Business</TH><TH>Status</TH><TH>Started</TH><TH>Duration</TH><TH>Detail</TH></TR>
                    </THead>
                    <TBody>
                      {jobs.map((job) => {
                        const stats = typeof job.stats === "string" ? JSON.parse(job.stats || "{}") : job.stats;
                        return (
                          <TR key={job.id}>
                            <TD className="text-xs font-medium">{jobLabel(job.name)}</TD>
                            <TD className="text-xs text-muted-foreground">{job.business_name || "Global"}</TD>
                            <TD><Badge tone={job.status === "success" ? "success" : job.status === "failed" ? "danger" : "muted"}>{statusLabel(job.status)}</Badge></TD>
                            <TD className="text-[11px] text-muted-foreground">{formatDateTime(job.started_at)}</TD>
                            <TD className="text-[11px] text-muted-foreground">{stats?.durationMs ? `${stats.durationMs}ms` : "—"}</TD>
                            <TD className="max-w-[320px] text-[11px] text-muted-foreground">{describeRun(job)}</TD>
                          </TR>
                        );
                      })}
                    </TBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Run a single job</CardTitle></CardHeader>
          <CardContent className="space-y-1.5">
            {SCHEDULED_JOBS.map((job) => (
              <form key={job} action={runAutomationAction}>
                <input type="hidden" name="job" value={job} />
                <Button type="submit" size="sm" variant="outline" className="w-full justify-start text-[11px]">
                  {jobLabel(job)}
                </Button>
              </form>
            ))}
            <p className="pt-2 text-[10px] leading-relaxed text-muted-foreground">
              Jobs are safe to run again. Each run claims a unique job and run-key pair, so a second run on the same day is
              skipped and the customer is not told twice.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Trigger from a scheduler</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Any scheduler can drive the jobs: Netlify scheduled functions, n8n, GitHub Actions or a container cron. Set
            <code> CRON_SECRET </code>(16 characters or more) and send it as a bearer header. <code>GET</code> works too.
          </p>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-[11px]">{`curl -X POST https://your-domain/api/cron/all \\
  -H "Authorization: Bearer $CRON_SECRET"`}</pre>
          <p>Individual jobs: {SCHEDULED_JOBS.join(", ")}.</p>
          <p>
            Each run claims a unique job and run-key pair, so a repeat run in the same day (or week/month) is skipped. A
            failed run retries three times, and every run is recorded in the execution log above.
          </p>
          <p>
            <span className="font-medium text-foreground">n8n:</span> create a scheduled workflow with an HTTP Request
            node calling the endpoint above with the bearer header, then branch on the JSON response to alert your team.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
