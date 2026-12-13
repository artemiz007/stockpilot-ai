import { requireBusiness } from "@/lib/auth";
import { aiConfigured } from "@/lib/ai";
import { billingConfigured } from "@/lib/billing";
import { emailConfigured, whatsappConfigured } from "@/lib/notifications";
import { getSetting } from "@/lib/audit";
import { sql } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Banner } from "@/components/ui/feedback";
import { jobLabel } from "@/lib/automation";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Integrations" };
export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  const ctx = await requireBusiness();
  const notifications = await sql<any>(
    `select channel, status, error, title, created_at from notifications where business_id=$1 order by created_at desc limit 10`,
    [ctx.business.id],
  );
  const jobs = await sql<any>(
    `select name, status, started_at, finished_at, stats, error from automation_jobs where business_id=$1 order by started_at desc limit 8`,
    [ctx.business.id],
  );
  const health = await getSetting<any>("system_health");

  const channels = [
    {
      name: "Email",
      purpose: "Verification, password resets and scheduled reports.",
      configured: emailConfigured(),
    },
    {
      name: "WhatsApp",
      purpose: "Expiry, low-stock and report messages to the owner.",
      configured: whatsappConfigured(),
    },
    {
      name: "AI assistant",
      purpose: "Answers questions about your stock in plain language.",
      configured: aiConfigured(),
    },
    {
      name: "Payments",
      purpose: "Card checkout, renewals and invoices.",
      configured: billingConfigured(),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Integrations"
        description="Connection status for email, WhatsApp, the AI assistant and payments."
      />

      <div className="grid gap-3 md:grid-cols-2">
        {channels.map((channel) => (
          <Card key={channel.name}>
            <CardContent className="space-y-1.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{channel.name}</p>
                <Badge tone={channel.configured ? "success" : "warning"}>
                  {channel.configured ? "Connected" : "Not connected"}
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{channel.purpose}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Expiry checks, low-stock checks and scheduled reports run on their own. There is nothing to set up here.
      </p>

      <div className="mt-4 space-y-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>Recent scheduled runs</CardTitle>
            <span className="text-xs text-muted-foreground">
              {health?.checkedAt ? `Last check ${formatDateTime(health.checkedAt)}` : "No check yet"}
            </span>
          </CardHeader>
          <CardContent className="p-0">
            {jobs.length === 0 ? (
              <div className="p-5 text-xs text-muted-foreground">
                No runs yet. Runs appear after the next scheduled check.
              </div>
            ) : (
              <Table>
                <THead>
                  <TR><TH>Job</TH><TH>Status</TH><TH>Started</TH></TR>
                </THead>
                <TBody>
                  {jobs.map((job, i) => (
                    <TR key={i}>
                      <TD className="text-xs">{jobLabel(job.name)}</TD>
                      <TD>
                        <Badge tone={job.status === "success" ? "success" : job.status === "failed" ? "danger" : "muted"}>
                          {job.status === "success" ? "Done" : job.status === "failed" ? "Failed" : "Skipped"}
                        </Badge>
                      </TD>
                      <TD className="text-xs text-muted-foreground">{formatDateTime(job.started_at)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Notification delivery log</CardTitle></CardHeader>
        <CardContent className="p-0">
          {notifications.length === 0 ? (
            <div className="p-5 text-xs text-muted-foreground">
              No messages yet. Alerts and reports appear here after they are sent.
            </div>
          ) : (
            <Table>
              <THead>
                <TR><TH>Title</TH><TH>Channel</TH><TH>Status</TH><TH>Detail</TH></TR>
              </THead>
              <TBody>
                {notifications.map((n, i) => (
                  <TR key={i}>
                    <TD className="max-w-[240px] truncate text-xs">{n.title}</TD>
                    <TD className="text-xs">{n.channel}</TD>
                    <TD><Badge tone={n.status === "sent" ? "success" : n.status === "failed" ? "danger" : "muted"}>{n.status}</Badge></TD>
                    <TD className="max-w-[280px] truncate text-xs text-muted-foreground">{n.error || "\u2014"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {!whatsappConfigured() ? (
        <Banner tone="info" className="mt-4">
          WhatsApp is not connected. WhatsApp alerts are recorded here as failed until the business number and token are
          added.
        </Banner>
      ) : null}
    </div>
  );
}
