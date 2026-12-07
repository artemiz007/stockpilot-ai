import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Building2, CreditCard } from "lucide-react";
import { customerList, platformOverview, systemHealthRow } from "@/lib/admin-queries";
import { failedJobCount } from "@/lib/automation";
import { formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata = { title: "Admin overview" };
export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [overview, health, failures, customers] = await Promise.all([
    platformOverview(),
    systemHealthRow(),
    failedJobCount(),
    customerList(),
  ]);

  const cards = [
    { label: "Businesses", value: overview.businesses, hint: `${overview.new30d} new in 30 days`, icon: Building2 },
    { label: "Active subscriptions", value: overview.active, hint: `${overview.trialing} trials running`, icon: CreditCard },
    { label: "MRR", value: formatMoney(overview.mrr, overview.billingCurrency), hint: `${formatMoney(overview.annualized, overview.billingCurrency)} annualised`, icon: CreditCard },
    { label: "Churn (30d)", value: `${overview.churnRate.toFixed(1)}%`, hint: `${overview.canceled} cancelled in total`, icon: AlertTriangle },
  ];

  return (
    <div>
      <PageHeader
        title="Platform overview"
        description="Real counts from the production database — no sample metrics."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/automation">Automation status <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="card-surface p-4">
            <div className="flex items-start justify-between">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{card.label}</p>
              <card.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="mt-2 text-2xl font-semibold">{card.value}</p>
            <p className="text-[11px] text-muted-foreground">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Users", value: overview.users, tone: "" },
          { label: "Products tracked", value: overview.products, tone: "" },
          { label: "Stock transactions", value: overview.transactions, tone: "" },
          { label: "Past-due subscriptions", value: overview.pastDue, tone: overview.pastDue > 0 ? "text-danger" : "" },
        ].map((item) => (
          <div key={item.label} className="card-surface p-4">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
            <p className={`mt-2 text-xl font-semibold ${item.tone}`}>{item.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Subscription distribution</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {overview.distribution.map((row) => {
              const total = overview.distribution.reduce((s, r) => s + Number(r.subscribers), 0) || 1;
              return (
                <div key={row.code}>
                  <div className="flex justify-between text-xs">
                    <span>{row.name}</span>
                    <span className="text-muted-foreground">{row.subscribers} subscriber(s)</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(Number(row.subscribers) / total) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>System health</CardTitle>
            <Badge tone={failures > 0 ? "danger" : "success"}>{failures > 0 ? `${failures} failed job(s)` : "jobs healthy"}</Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {[
              ["Failed automation (7d)", overview.failures.failed_jobs],
              ["Failed payment events (30d)", overview.failures.failed_payments],
              ["Failed notifications (7d)", overview.failures.failed_notifications],
              ["Open support tickets", overview.failures.open_tickets],
              ["Suspended accounts", overview.suspended],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex justify-between border-b border-border pb-1.5 last:border-0 last:pb-0">
                <span className="text-muted-foreground">{label}</span>
                <span className={Number(value) > 0 ? "font-medium text-warning" : "font-medium"}>{value}</span>
              </div>
            ))}
            {health?.value ? (
              <p className="pt-1 text-[10px] text-muted-foreground">
                Last health check: {String((health.value as any).checkedAt ?? "").slice(0, 19).replace("T", " ")} · transactions 24h:{" "}
                {(health.value as any).tx_24h ?? 0}
              </p>
            ) : (
              <p className="pt-1 text-[10px] text-muted-foreground">Run the system_health job to record a health snapshot.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Newest businesses</CardTitle>
          <Button asChild size="sm" variant="ghost"><Link href="/admin/customers">All customers</Link></Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <THead>
              <TR><TH>Business</TH><TH>Owner</TH><TH>Status</TH><TH align="right">Products</TH><TH align="right">Members</TH></TR>
            </THead>
            <TBody>
              {customers.slice(0, 8).map((row) => (
                <TR key={row.id}>
                  <TD>
                    <span className="font-medium">{row.name}</span>
                    <p className="text-[11px] text-muted-foreground">{row.category} · {row.currency}</p>
                  </TD>
                  <TD className="text-xs text-muted-foreground">{row.owner_email || "—"}</TD>
                  <TD><Badge tone={row.status === "active" ? "success" : "danger"}>{row.status}</Badge></TD>
                  <TD align="right" className="text-xs tabular-nums">{row.products}</TD>
                  <TD align="right" className="text-xs tabular-nums">{row.members}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
