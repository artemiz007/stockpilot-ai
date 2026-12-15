import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  PackageCheck,
  PackageX,
  Plus,
  ScanBarcode,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { sqlOne } from "@/lib/db";
import {
  categoryDistribution,
  dashboardStats,
  lowStockProducts,
  monthlyActivity,
  recentMovements,
  reorderSuggestions,
} from "@/lib/queries";
import { expiryOverview } from "@/lib/inventory";
import { MOVEMENT_LABELS, formatMoney, type MovementType } from "@/lib/domain";
import { PageHeader, MoneyStat, StatCard } from "@/components/page-header";
import { ActivityChart, CategoryPie } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR, EmptyState } from "@/components/ui/table";
import { Banner } from "@/components/ui/feedback";
import { WelcomeTour } from "@/components/onboarding/welcome-tour";
import { formatDate, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string; error?: string }> }) {
  const ctx = await requireBusiness();
  const params = await searchParams;
  const id = ctx.business.id;
  const currency = ctx.business.currency;

  const [stats, expiry, lowStock, reorders, movements, activity, categories] = await Promise.all([
    dashboardStats(id),
    expiryOverview(id),
    lowStockProducts(id),
    reorderSuggestions(id),
    recentMovements(id, 8),
    monthlyActivity(id, 6),
    categoryDistribution(id),
  ]);

  const expiringSoon = [...expiry.d3, ...expiry.d7, ...expiry.d30].slice(0, 6);
  const estimatedReorderCost = reorders.reduce((sum, r) => sum + r.estimatedCost, 0);
  const pendingApprovals =
    ctx.membership.role === "owner"
      ? Number(
          (
            await sqlOne<{ count: string }>(
              `select count(*)::text as count from purchase_orders where business_id=$1 and status='pending_approval'`,
              [id],
            )
          )?.count ?? 0,
        )
      : 0;

  return (
    <div>
      <PageHeader
        title={`Good to see you, ${ctx.user.full_name.split(" ")[0] || "there"}`}
        description={`${ctx.business.name} · ${ctx.entitlements.planName} plan · ${ctx.business.timezone}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/movements">
                <ScanBarcode className="h-4 w-4" /> Record movement
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/inventory/new">
                <Plus className="h-4 w-4" /> Add product
              </Link>
            </Button>
          </>
        }
      />

      {params.welcome ? (
        <WelcomeTour
          userName={ctx.user.full_name}
          businessName={ctx.business.name}
          planName={ctx.entitlements.planName}
        />
      ) : null}
      {params.error === "owner_only" ? <Banner tone="danger" className="mb-4">That area is restricted to the business owner.</Banner> : null}
      {ctx.entitlements.access === "read_only" ? (
        <Banner tone="warning" className="mb-4">
          Your subscription is inactive, so the workspace is read-only.{" "}
          <Link href="/billing" className="underline">Choose a plan</Link> to record stock movements again.
        </Banner>
      ) : null}
      {stats.products === 0 ? (
        <Banner tone="info" className="mb-4">
          No products yet.{" "}
          <Link href="/inventory/import" className="underline">Import a CSV</Link> from Excel/Sheets, or{" "}
          <Link href="/inventory/new" className="underline">add your first product</Link>.
        </Banner>
      ) : null}

      {pendingApprovals > 0 ? (
        <Banner tone="warning" className="mb-4">
          {pendingApprovals} purchase order(s) wait for your approval.{" "}
          <Link href="/purchase-orders" className="underline">Review and approve</Link> before stock is received.
        </Banner>
      ) : null}

      <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MoneyStat label="Inventory value" value={stats.stockValue} currency={currency} hint={`${stats.products} active products`} />
        <StatCard label="Total quantity" value={stats.totalQuantity} hint={`${stats.totalQuantity > 0 ? "units across all batches" : "no stock recorded"}`} />
        <StatCard
          label="Low stock"
          value={stats.lowStock}
          tone={stats.lowStock > 0 ? "warning" : "success"}
          hint={reorders.length ? `${reorders.length} reorder suggestion(s)` : "all above minimum"}
          icon={<PackageX className="h-4 w-4" />}
        />
        <StatCard
          label="Expiring in 7 days"
          value={stats.expiring7Qty}
          tone={stats.expiring7Qty > 0 ? "warning" : "success"}
          hint={`${formatMoney(stats.expiring30Value, currency)} at risk in 30 days`}
          icon={<CalendarClock className="h-4 w-4" />}
        />
      </div>

      <div className="stagger mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Expired stock" value={stats.expiredQty} tone={stats.expiredQty > 0 ? "danger" : "success"} hint={`${formatMoney(stats.expiredValue, currency)} to write off`} icon={<AlertTriangle className="h-4 w-4" />} />
        <MoneyStat label="Wastage (30 days)" value={stats.wasteValue30} currency={currency} hint={`${stats.wasteQty30} units damaged or expired`} tone={stats.wasteValue30 > 0 ? "warning" : "success"} />
        <StatCard label="Movements (30 days)" value={stats.transactions30} hint={`${stats.inbound30} in · ${stats.outbound30} out`} icon={<PackageCheck className="h-4 w-4" />} />
        <MoneyStat label="Suggested reorder value" value={estimatedReorderCost} currency={currency} hint="estimate — requires your approval" icon={<Wallet className="h-4 w-4" />} />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <Card className="spotlight xl:col-span-2" data-reveal data-spotlight>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Stock activity by month</CardTitle>
            <span className="text-[11px] text-muted-foreground">last 6 months</span>
          </CardHeader>
          <CardContent>
            <ActivityChart data={activity} />
          </CardContent>
        </Card>
        <Card className="spotlight" data-reveal data-spotlight>
          <CardHeader>
            <CardTitle>Valuation by category</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryPie data={categories} />
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card className="spotlight" data-reveal data-spotlight>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Expiring soon</CardTitle>
            <Link href="/expiry" className="text-[11px] text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="p-0 pb-1">
            {expiringSoon.length === 0 ? (
              <EmptyState title="Nothing expiring in 30 days" description="Enable expiry tracking on perishable products and record batches with expiry dates to see them here." />
            ) : (
              <ul className="divide-y divide-border">
                {expiringSoon.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Batch {item.batchNumber || "—"} · {item.quantity} {item.unit} · {formatMoney(item.value, currency)}
                      </p>
                    </div>
                    <Badge tone={item.daysRemaining < 0 ? "danger" : item.daysRemaining <= 3 ? "danger" : item.daysRemaining <= 7 ? "warning" : "info"}>
                      {item.daysRemaining < 0 ? `${Math.abs(item.daysRemaining)}d overdue` : `${item.daysRemaining}d left`}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="spotlight" data-reveal data-spotlight>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Reorder recommendations</CardTitle>
            <Link href="/low-stock" className="text-[11px] text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="p-0 pb-1">
            {reorders.length === 0 ? (
              <EmptyState title="Stock levels look healthy" description="Set minimum stock levels on products and the system will suggest reorder quantities when they run low." />
            ) : (
              <ul className="divide-y divide-border">
                {reorders.slice(0, 6).map((r) => (
                  <li key={r.productId} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{r.productName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        On hand {r.currentQuantity} · min {r.minStock} · {r.basis === "history" ? `${r.daysOfCover ?? "—"} days cover` : "threshold based"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">+{r.suggestedQuantity}</p>
                      <p className="text-[10px] text-muted-foreground">est. {formatMoney(r.estimatedCost, currency)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="spotlight mt-4" data-reveal data-spotlight>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Recent stock movements</CardTitle>
          <Link href="/movements" className="text-[11px] text-primary hover:underline">Full ledger</Link>
        </CardHeader>
        <CardContent className="p-0">
          {movements.length === 0 ? (
            <EmptyState
              title="No movements yet"
              description="Record a receipt, sale or adjustment to start building the audit trail."
              action={<Button asChild size="sm"><Link href="/movements">Record movement</Link></Button>}
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Product</TH>
                  <TH>Type</TH>
                  <TH align="right">Quantity</TH>
                  <TH>By</TH>
                  <TH>When</TH>
                </TR>
              </THead>
              <TBody>
                {movements.map((m) => (
                  <TR key={m.id}>
                    <TD>
                      <span className="font-medium">{m.productName}</span>
                      <span className="ml-2 text-[11px] text-muted-foreground">{m.reference || ""}</span>
                    </TD>
                    <TD>
                      <Badge tone={m.quantity > 0 ? "success" : m.type === "damaged" || m.type === "expired" ? "danger" : "muted"}>
                        {MOVEMENT_LABELS[m.type as MovementType] ?? m.type}
                      </Badge>
                    </TD>
                    <TD align="right">
                      <span className={m.quantity > 0 ? "text-success" : "text-foreground"}>
                        {m.quantity > 0 ? "+" : ""}{m.quantity} {m.unit}
                      </span>
                    </TD>
                    <TD className="text-xs text-muted-foreground">{m.userName}</TD>
                    <TD className="text-xs text-muted-foreground">{formatDateTime(m.createdAt)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="stagger mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { href: "/assistant", icon: Sparkles, title: "Ask the AI assistant", body: "“What should I purchase tomorrow?”" },
          { href: "/analytics", icon: TrendingDown, title: "Review wastage", body: "Find the products leaking margin." },
          { href: "/reports", icon: CalendarClock, title: "Schedule reports", body: "Daily, weekly and monthly summaries." },
        ].map((item) => (
          <Link key={item.href} href={item.href} data-spotlight className="card-surface card-interactive spotlight hover-group flex items-start gap-3 p-4 transition-colors hover:border-primary/40">
            <span className="icon-tile flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
              <item.icon className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-medium">{item.title}</span>
              <span className="block text-xs text-muted-foreground">{item.body}</span>
            </span>
            <ArrowRight className="ml-auto mt-1 h-3.5 w-3.5 text-muted-foreground" />
          </Link>
        ))}
      </div>

      <p className="mt-4 text-[11px] text-muted-foreground">
        Figures are computed from recorded transactions. Last refresh {formatDate(new Date())}.{" "}
        <Link href="/dashboard?welcome=1" className="text-primary hover:underline">
          Show the tour again
        </Link>
      </p>
    </div>
  );
}
