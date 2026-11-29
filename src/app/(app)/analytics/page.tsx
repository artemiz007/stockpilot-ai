import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import {
  categoryDistribution,
  dashboardStats,
  lowStockProducts,
  monthlyActivity,
  topWastage,
} from "@/lib/queries";
import { formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { ActivityChart, CategoryPie, WastageTrend } from "@/components/charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const ctx = await requireBusiness();
  const params = await searchParams;
  const months = Math.min(Math.max(Number(params.range || 6), 3), 12);
  const currency = ctx.business.currency;

  if (!ctx.entitlements.advancedAnalytics && ctx.entitlements.planCode === "starter") {
    return (
      <div>
        <PageHeader title="Analytics" description="Deeper inventory analytics are available on the Professional plan." />
        <Card>
          <CardContent className="space-y-3 p-6 text-sm">
            <p className="text-muted-foreground">
              Your {ctx.entitlements.planName} plan includes the dashboard summary, expiry and low-stock views. Upgrade to
              Professional for wastage trends, category valuation and exportable date ranges.
            </p>
            <Button asChild><Link href="/billing">Compare plans</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [stats, categories, activity, wastage, low] = await Promise.all([
    dashboardStats(ctx.business.id),
    categoryDistribution(ctx.business.id),
    monthlyActivity(ctx.business.id, months),
    topWastage(ctx.business.id, 10),
    lowStockProducts(ctx.business.id),
  ]);

  const wastageRate = stats.stockValue > 0 ? (stats.wasteValue30 / stats.stockValue) * 100 : 0;

  return (
    <div>
      <PageHeader
        title="Analytics"
        description="Every figure below is computed from recorded stock transactions — nothing is estimated except reorder quantities."
        actions={
          <div className="flex gap-1">
            {[3, 6, 12].map((m) => (
              <Button key={m} asChild size="sm" variant={months === m ? "default" : "outline"}>
                <Link href={`/analytics?range=${m}`}>{m}m</Link>
              </Button>
            ))}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Inventory value", value: formatMoney(stats.stockValue, currency), hint: `${stats.products} products` },
          { label: "Wastage (30d)", value: formatMoney(stats.wasteValue30, currency), hint: `${wastageRate.toFixed(1)}% of stock value` },
          { label: "Turnover proxy (30d)", value: `${stats.outbound30}`, hint: "units issued or sold" },
          { label: "Expired value", value: formatMoney(stats.expiredValue, currency), hint: `${stats.expiredQty} units on hand` },
        ].map((s) => (
          <div key={s.label} className="card-surface p-4">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{s.label}</p>
            <p className="mt-1 text-xl font-semibold">{s.value}</p>
            <p className="text-[11px] text-muted-foreground">{s.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Inbound, outbound and wastage</CardTitle></CardHeader>
          <CardContent><ActivityChart data={activity} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Category valuation</CardTitle></CardHeader>
          <CardContent><CategoryPie data={categories} /></CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Wastage trend</CardTitle></CardHeader>
          <CardContent><WastageTrend data={activity.map((a) => ({ month: a.month, wastage: a.wastage }))} /></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Highest wastage (90 days)</CardTitle>
            <span className="text-[11px] text-muted-foreground">damaged + expired</span>
          </CardHeader>
          <CardContent className="p-0">
            {wastage.length === 0 ? (
              <EmptyState title="No wastage recorded" description="Damage and expiry write-offs will appear here once logged." />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Product</TH>
                    <TH align="right">Quantity</TH>
                    <TH align="right">Value</TH>
                  </TR>
                </THead>
                <TBody>
                  {wastage.map((w) => (
                    <TR key={w.id}>
                      <TD className="font-medium">{w.name}</TD>
                      <TD align="right" className="tabular-nums">{w.quantity} {w.unit}</TD>
                      <TD align="right" className="tabular-nums">{formatMoney(w.value, currency)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Category breakdown</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR><TH>Category</TH><TH align="right">Products</TH><TH align="right">Value</TH></TR>
              </THead>
              <TBody>
                {categories.map((c) => (
                  <TR key={c.name}>
                    <TD>{c.name}</TD>
                    <TD align="right" className="tabular-nums">{c.products}</TD>
                    <TD align="right" className="tabular-nums">{formatMoney(c.value, currency)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Products needing attention</CardTitle>
            <Button asChild size="sm" variant="ghost"><Link href="/low-stock">All</Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {low.length === 0 ? (
              <p className="text-xs text-muted-foreground">Every product is above its minimum level.</p>
            ) : (
              low.slice(0, 8).map((p) => (
                <div key={p.id} className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0 last:pb-0">
                  <span>{p.name}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    {p.currentQuantity} / {p.minStock} {p.unit}
                    <Badge tone={p.outOfStock ? "danger" : "warning"}>{p.outOfStock ? "out" : "low"}</Badge>
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
