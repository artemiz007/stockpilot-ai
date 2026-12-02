import Link from "next/link";
import { CalendarClock, CheckCircle2 } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { openAlerts } from "@/lib/queries";
import { expiryOverview } from "@/lib/inventory";
import { formatMoney } from "@/lib/domain";
import { expiryAdvice } from "@/lib/expiry-advice";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { resolveAlertAction } from "@/app/actions/inventory";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Expiry management" };
export const dynamic = "force-dynamic";

export default async function ExpiryPage() {
  const ctx = await requireBusiness();
  const currency = ctx.business.currency;
  const [overview, alerts] = await Promise.all([expiryOverview(ctx.business.id), openAlerts(ctx.business.id)]);

  const buckets = [
    { key: "expired", title: "Expired", tone: "danger" as const, items: overview.expired, description: "Remove from sale and record an expired movement to keep valuation honest." },
    { key: "d3", title: "Expiring within 3 days", tone: "danger" as const, items: overview.d3, description: "Prioritise these for promotions, prep or transfer." },
    { key: "d7", title: "Expiring within 7 days", tone: "warning" as const, items: overview.d7, description: "Plan usage before the weekend rush." },
    { key: "d30", title: "Expiring within 30 days", tone: "info" as const, items: overview.d30, description: "Adjust purchasing so these sell through." },
  ];

  const expiryAlerts = alerts.filter((a) => a.type === "expiring" || a.type === "expired");

  return (
    <div>
      <PageHeader
        title="Expiry management"
        description={`Batches with expiry dates for ${ctx.business.name}. Value at risk in the next 30 days: ${formatMoney(overview.atRiskValue, currency)}.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/settings">Alert schedule</Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: "Expired", value: overview.expired.length, tone: "text-danger" },
          { label: "≤ 3 days", value: overview.d3.length, tone: "text-danger" },
          { label: "≤ 7 days", value: overview.d7.length, tone: "text-warning" },
          { label: "≤ 30 days", value: overview.d30.length, tone: "" },
        ].map((s) => (
          <div key={s.label} className="card-surface p-4">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{s.label}</p>
            <p className={`mt-1 text-2xl font-semibold ${s.tone}`}>{s.value}</p>
            <p className="text-[11px] text-muted-foreground">batches</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {buckets.map((bucket) => (
          <Card key={bucket.key}>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CalendarClock className="h-3.5 w-3.5" /> {bucket.title}
              </CardTitle>
              <Badge tone={bucket.tone}>{bucket.items.length}</Badge>
            </CardHeader>
            <CardContent className="p-0">
              {bucket.items.length === 0 ? (
                <div className="px-5 pb-5 text-xs text-muted-foreground">Nothing in this window.</div>
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Product</TH>
                      <TH align="right">Qty</TH>
                      <TH>Expiry</TH>
                      <TH align="right">Value</TH>
                      <TH>Suggested action</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {bucket.items.slice(0, 8).map((item) => (
                      <TR key={item.id}>
                        <TD>
                          <Link href={`/inventory/${item.productId}`} className="font-medium hover:text-primary">{item.name}</Link>
                          <p className="text-[11px] text-muted-foreground">{item.batchNumber || "default"} · {item.sku}</p>
                        </TD>
                        <TD align="right" className="tabular-nums">{item.quantity} {item.unit}</TD>
                        <TD className="text-xs">
                          {formatDate(item.expiryDate)}
                          <span className="block text-[10px] text-muted-foreground">
                            {item.daysRemaining < 0 ? `${Math.abs(item.daysRemaining)}d ago` : `in ${item.daysRemaining}d`}
                          </span>
                        </TD>
                        <TD align="right" className="text-xs tabular-nums">{formatMoney(item.value, currency)}</TD>
                        <TD className="text-xs">
                          <span className={item.daysRemaining < 0 ? "text-danger" : item.daysRemaining <= 7 ? "text-warning" : "text-muted-foreground"}>{expiryAdvice(item.daysRemaining).action}</span>
                          {expiryAdvice(item.daysRemaining).discountPercent > 0 ? <span className="block text-[10px] text-muted-foreground">{expiryAdvice(item.daysRemaining).discountPercent}% off</span> : null}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
              <p className="px-5 pb-4 pt-2 text-[11px] text-muted-foreground">{bucket.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Open expiry alerts</CardTitle>
          <span className="text-[11px] text-muted-foreground">deduplicated per batch and threshold</span>
        </CardHeader>
        <CardContent className="p-0">
          {expiryAlerts.length === 0 ? (
            <EmptyState
              title="No open expiry alerts"
              description="The nightly scan raises alerts when a batch reaches your configured thresholds (30, 14, 7, 3 and 0 days by default)."
            />
          ) : (
            <ul className="divide-y divide-border">
              {expiryAlerts.map((alert) => (
                <li key={alert.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-sm">{alert.message}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {alert.type === "expired" ? "Expired" : `${alert.thresholdDays}-day threshold`} · opened {formatDate(alert.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={alert.severity === "critical" ? "danger" : "warning"}>{alert.severity}</Badge>
                    <form action={resolveAlertAction}>
                      <input type="hidden" name="id" value={alert.id} />
                      <input type="hidden" name="mode" value="resolve" />
                      <Button type="submit" size="sm" variant="outline">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                      </Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="mt-4 text-[11px] text-muted-foreground">
        Alerts are generated server-side by the scheduled scan — no browser needs to be open. Configure intervals in Settings.
      </p>
    </div>
  );
}
