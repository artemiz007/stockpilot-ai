import { platformOverview, revenueMetrics } from "@/lib/admin-queries";
import { formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR, EmptyState } from "@/components/ui/table";
import { BarChartCard } from "@/components/admin/revenue-chart";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Admin · Revenue" };
export const dynamic = "force-dynamic";

export default async function AdminRevenuePage() {
  const [overview, revenue] = await Promise.all([platformOverview(), revenueMetrics()]);

  return (
    <div>
      <PageHeader title="Revenue" description="Recurring revenue from live subscriptions and invoice history from real payment records." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "MRR", value: formatMoney(overview.mrr, overview.billingCurrency), hint: "active + past due" },
          { label: "ARR (annualised)", value: formatMoney(overview.annualized, overview.billingCurrency), hint: "12 × MRR equivalent" },
          { label: "Collected (all time)", value: formatMoney(revenue.collected, revenue.currency), hint: `${revenue.invoiceCount} invoices` },
          { label: "Outstanding", value: formatMoney(revenue.outstanding, revenue.currency), hint: "failed or open invoices" },
        ].map((card) => (
          <div key={card.label} className="card-surface p-4">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{card.label}</p>
            <p className="mt-2 text-xl font-semibold">{card.value}</p>
            <p className="text-[11px] text-muted-foreground">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <Card>
          <CardHeader><CardTitle>Invoiced revenue by month</CardTitle></CardHeader>
          <CardContent>
            <BarChartCard data={revenue.invoices} />
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recent invoices</CardTitle></CardHeader>
          <CardContent className="p-0">
            {revenue.recentInvoices.length === 0 ? (
              <EmptyState title="No invoices yet" description="Invoices are created on successful payment or plan activation." />
            ) : (
              <Table>
                <THead><TR><TH>Business</TH><TH>Number</TH><TH align="right">Amount</TH><TH>Status</TH></TR></THead>
                <TBody>
                  {revenue.recentInvoices.map((inv, i) => (
                    <TR key={i}>
                      <TD className="text-xs">{inv.business_name}</TD>
                      <TD className="font-mono text-[11px]">{inv.number}</TD>
                      <TD align="right" className="tabular-nums text-xs">{formatMoney(inv.amount, inv.currency)}</TD>
                      <TD><Badge tone={inv.status === "paid" ? "success" : inv.status === "failed" ? "danger" : "muted"}>{inv.status}</Badge></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Failed payments</CardTitle></CardHeader>
          <CardContent className="p-0">
            {revenue.failedPayments.length === 0 ? (
              <EmptyState title="No failed payments" description="Payment failures from the provider webhook would be listed here." />
            ) : (
              <Table>
                <THead><TR><TH>Event</TH><TH>When</TH><TH>Error</TH></TR></THead>
                <TBody>
                  {revenue.failedPayments.map((p, i) => (
                    <TR key={i}>
                      <TD className="text-[11px]">{p.type}</TD>
                      <TD className="text-[11px] text-muted-foreground">{formatDate(p.created_at)}</TD>
                      <TD className="max-w-[220px] truncate text-[10px] text-muted-foreground">{p.error || "—"}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
