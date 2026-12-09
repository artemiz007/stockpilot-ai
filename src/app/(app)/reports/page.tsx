import Link from "next/link";
import { CalendarDays, Download, Send } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { recentReports } from "@/lib/reports";
import { sqlOne } from "@/lib/db";
import { generateReportAction } from "@/app/actions/reports";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Banner } from "@/components/ui/feedback";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const ctx = await requireBusiness();
  const [reports, prefs] = await Promise.all([
    recentReports(ctx.business.id, 20),
    sqlOne<any>(`select * from notification_preferences where business_id=$1`, [ctx.business.id]),
  ]);

  const schedule = [
    { label: "Daily summary", enabled: prefs?.daily_summary !== false, body: "Low stock, expiry alerts and the previous day's movements." },
    { label: "Weekly overview", enabled: prefs?.weekly_report !== false, body: "Inventory overview, wastage and reorder recommendations." },
    { label: "Monthly valuation", enabled: prefs?.monthly_report !== false, body: "Inventory valuation, expiry losses and movement history." },
  ];

  return (
    <div>
      <PageHeader
        title="Reports"
        description={`Scheduled in ${ctx.business.timezone} at ${prefs?.report_time || "08:00"}. Delivery uses email and WhatsApp when configured.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/settings">Report settings</Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {schedule.map((item) => (
          <div key={item.label} className="card-surface p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{item.label}</p>
              <Badge tone={item.enabled ? "success" : "muted"}>{item.enabled ? "on" : "off"}</Badge>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{item.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Generated reports</CardTitle>
            <Button asChild size="sm" variant="ghost">
              <a href="/api/inventory/export?dataset=transactions" download>
                <Download className="h-3.5 w-3.5" /> Export ledger
              </a>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {reports.length === 0 ? (
              <EmptyState title="No reports yet" description="Generate one now, or wait for the next scheduled run (daily 08:00 in your timezone)." />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Type</TH>
                    <TH>Period</TH>
                    <TH>Status</TH>
                    <TH>Created</TH>
                    <TH align="right">Open</TH>
                  </TR>
                </THead>
                <TBody>
                  {reports.map((r) => (
                    <TR key={r.id}>
                      <TD className="capitalize">{r.type}</TD>
                      <TD className="text-xs text-muted-foreground">
                        {String(r.period_start).slice(0, 10)} → {String(r.period_end).slice(0, 10)}
                      </TD>
                      <TD><Badge tone={r.status === "sent" ? "success" : "muted"}>{r.status}</Badge></TD>
                      <TD className="text-xs text-muted-foreground">{formatDate(r.created_at)}</TD>
                      <TD align="right">
                        <Button asChild size="sm" variant="outline"><Link href={`/reports/${r.id}`}>Open report</Link></Button>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <div className="space-y-3">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5" /> Generate now</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {(["daily", "weekly", "monthly"] as const).map((type) => (
                <form key={type} action={generateReportAction} className="flex gap-2">
                  <input type="hidden" name="type" value={type} />
                  <Button type="submit" variant="outline" size="sm" className="flex-1 justify-start capitalize">
                    {type} report
                  </Button>
                  <Button type="submit" name="deliver" value="1" size="sm" variant="ghost" aria-label={`Generate and email ${type} report`}>
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </form>
              ))}
              <p className="text-[11px] text-muted-foreground">
                “Send” also delivers by email/WhatsApp if those channels are configured; otherwise the report is stored and
                the delivery result is recorded on the notification.
              </p>
            </CardContent>
          </Card>
          {prefs && prefs.report_email === false ? (
            <Banner tone="warning">
              Email delivery is disabled in your notification preferences. Reports are still generated and viewable here.
            </Banner>
          ) : null}
        </div>
      </div>
    </div>
  );
}
