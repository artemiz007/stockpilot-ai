import { jobHistory, SCHEDULED_JOBS } from "@/lib/automation";
import { runAutomationAction } from "@/app/actions/admin";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR, EmptyState } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Admin · Scheduled jobs" };
export const dynamic = "force-dynamic";

export default async function AdminAutomationPage() {
  const jobs = await jobHistory(80);
  const failed = jobs.filter((j) => j.status === "failed");

  return (
    <div>
      <PageHeader
        title="Scheduled jobs"
        description="Scheduled jobs run per business with per-day deduplication, three retries and a recorded result. Trigger a job manually for support or verification."
        actions={
          <form action={runAutomationAction}>
            <input type="hidden" name="job" value="all" />
            <Button type="submit" size="sm">Run all jobs now</Button>
          </form>
        }
      />

      {failed.length > 0 ? (
        <Card className="mb-4 border-danger/40">
          <CardHeader><CardTitle className="text-danger">{failed.length} failed run(s) in the last 80</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-xs">
            {failed.slice(0, 5).map((job) => (
              <p key={job.id} className="text-muted-foreground">
                <span className="font-medium text-foreground">{job.name}</span> · {job.business_name || "global"} ·{" "}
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
              <Table>
                <THead>
                  <TR><TH>Job</TH><TH>Business</TH><TH>Status</TH><TH>Started</TH><TH>Duration</TH><TH>Detail</TH></TR>
                </THead>
                <TBody>
                  {jobs.map((job) => {
                    const stats = typeof job.stats === "string" ? JSON.parse(job.stats || "{}") : job.stats;
                    return (
                      <TR key={job.id}>
                        <TD className="text-xs font-medium">{job.name}</TD>
                        <TD className="text-xs text-muted-foreground">{job.business_name || "global"}</TD>
                        <TD><Badge tone={job.status === "success" ? "success" : job.status === "failed" ? "danger" : "muted"}>{job.status}</Badge></TD>
                        <TD className="text-[11px] text-muted-foreground">{formatDateTime(job.started_at)}</TD>
                        <TD className="text-[11px] text-muted-foreground">{stats?.durationMs ? `${stats.durationMs}ms` : "—"}</TD>
                        <TD className="max-w-[240px] truncate text-[10px] text-muted-foreground">
                          {job.error ? job.error : stats ? JSON.stringify(stats).slice(0, 120) : "—"}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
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
                  {job}
                </Button>
              </form>
            ))}
            <p className="pt-2 text-[10px] leading-relaxed text-muted-foreground">
              Jobs are safe to re-run: each claims a unique (job, run-key) row so a second run the same day is skipped, not
              duplicated into customer notifications.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
