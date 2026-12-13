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
      name: "Email (Resend)",
      purpose: "Verification, password resets, alerts and scheduled reports.",
      configured: emailConfigured(),
      env: "RESEND_API_KEY, EMAIL_FROM",
    },
    {
      name: "WhatsApp Business Cloud API",
      purpose: "Expiry, low-stock and report messages to the owner's number.",
      configured: whatsappConfigured(),
      env: "WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID",
    },
    {
      name: "OpenAI (AI assistant)",
      purpose: "Natural-language inventory questions through read-only tools.",
      configured: aiConfigured(),
      env: "OPENAI_API_KEY, OPENAI_MODEL",
    },
    {
      name: "Paddle Billing",
      purpose: "Card checkout, renewals, invoices and payment webhooks.",
      configured: billingConfigured(),
      env: "PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Integrations"
        description="Configured status is read from server environment variables — keys never reach the browser."
      />

      <div className="grid gap-3 md:grid-cols-2">
        {channels.map((channel) => (
          <Card key={channel.name}>
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{channel.name}</p>
                <Badge tone={channel.configured ? "success" : "warning"}>{channel.configured ? "connected" : "not configured"}</Badge>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">{channel.purpose}</p>
              <p className="font-mono text-[10px] text-muted-foreground">{channel.env}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Automation endpoints</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <p>
              Scheduled work is exposed as secured endpoints, so any scheduler (Netlify scheduled functions, n8n,
              GitHub Actions, a container cron) can drive it. Authenticate with the <code>CRON_SECRET</code> you set in the environment:
            </p>
            <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-[11px]">{`curl -X POST https://your-domain/api/cron/all \\
  -H "Authorization: Bearer $CRON_SECRET"`}</pre>
            <p>
              Individual jobs: expiry_scan, low_stock_scan, automations, alert_digest, daily_report, weekly_report,
              monthly_report, subscription_renewals, trial_reminders, payment_reminders, cleanup, system_health.
            </p>
            <p>
              Each run is deduplicated per business per day (or week/month), retried up to three times and recorded in
              the automation log below.
            </p>
            <p className="pt-1">
              <span className="font-medium text-foreground">n8n:</span> create a scheduled workflow with an HTTP Request
              node calling the endpoint above with the bearer header; then optionally branch on the JSON response to post
              to Slack or WhatsApp.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent automation runs</CardTitle>
            <span className="text-[11px] text-muted-foreground">{health ? `health checked ${String(health.checkedAt ?? "").slice(0, 16)}` : "health: pending"}</span>
          </CardHeader>
          <CardContent className="p-0">
            {jobs.length === 0 ? (
              <div className="p-5 text-xs text-muted-foreground">
                No runs yet. Trigger <code>/api/cron/all</code> or wait for your platform scheduler.
              </div>
            ) : (
              <Table>
                <THead>
                  <TR><TH>Job</TH><TH>Status</TH><TH>Started</TH></TR>
                </THead>
                <TBody>
                  {jobs.map((job, i) => (
                    <TR key={i}>
                      <TD className="text-xs">{job.name}</TD>
                      <TD><Badge tone={job.status === "success" ? "success" : job.status === "failed" ? "danger" : "muted"}>{job.status}</Badge></TD>
                      <TD className="text-[11px] text-muted-foreground">{String(job.started_at).slice(0, 16)}</TD>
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
            <div className="p-5 text-xs text-muted-foreground">No notifications yet. Alerts and reports will appear here.</div>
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
                    <TD className="max-w-[280px] truncate text-[10px] text-muted-foreground">{n.error || "—"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {!whatsappConfigured() ? (
        <Banner tone="info" className="mt-4">
          WhatsApp messages require a Meta WhatsApp Business account, an approved phone number and a permanent access token.
          Until those exist, WhatsApp notifications are recorded as failed with an explicit reason — never silently dropped.
        </Banner>
      ) : null}
    </div>
  );
}
