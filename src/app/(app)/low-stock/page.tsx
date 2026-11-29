import Link from "next/link";
import { AlertTriangle, ShoppingCart } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { lowStockProducts, reorderSuggestions } from "@/lib/queries";
import { formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PurchaseOrderComposer } from "@/components/inventory/purchase-order-composer";

export const metadata = { title: "Low stock" };
export const dynamic = "force-dynamic";

export default async function LowStockPage() {
  const ctx = await requireBusiness();
  const currency = ctx.business.currency;
  const [low, suggestions] = await Promise.all([lowStockProducts(ctx.business.id), reorderSuggestions(ctx.business.id, true)]);
  const lowIds = new Set(low.map((p) => p.id));
  const relevant = suggestions.filter((s) => lowIds.has(s.productId) || s.suggestedQuantity > 0);
  const totalCost = relevant.reduce((sum, s) => sum + s.estimatedCost, 0);

  return (
    <div>
      <PageHeader
        title="Low stock & reorder"
        description="Products at or below their minimum level, with suggested purchase quantities. Suggestions are estimates — nothing is ordered automatically."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/purchase-orders"><ShoppingCart className="h-4 w-4" /> Purchase orders</Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card-surface p-4">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Below minimum</p>
          <p className="mt-1 text-2xl font-semibold text-warning">{low.length}</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Out of stock</p>
          <p className="mt-1 text-2xl font-semibold text-danger">{low.filter((p) => p.outOfStock).length}</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Estimated reorder cost</p>
          <p className="mt-1 text-2xl font-semibold">{formatMoney(totalCost, currency)}</p>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Reorder suggestions</CardTitle>
          <span className="text-[11px] text-muted-foreground">“History” = based on 30-day usage · “Threshold” = minimum level only</span>
        </CardHeader>
        <CardContent className="p-0">
          {relevant.length === 0 ? (
            <EmptyState
              title="Nothing needs reordering"
              description="Set minimum stock levels per product and record sales to receive usage-based suggestions."
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Product</TH>
                  <TH align="right">On hand</TH>
                  <TH align="right">Min</TH>
                  <TH align="right">Target</TH>
                  <TH align="right">Suggested</TH>
                  <TH>Basis</TH>
                  <TH align="right">Est. cost</TH>
                </TR>
              </THead>
              <TBody>
                {relevant.map((s) => (
                  <TR key={s.productId}>
                    <TD>
                      <span className="font-medium">{s.productName}</span>
                      {s.daysOfCover !== null ? (
                        <p className="text-[11px] text-muted-foreground">{s.daysOfCover} days of cover at current usage</p>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">no usage history</p>
                      )}
                    </TD>
                    <TD align="right" className={s.currentQuantity <= s.minStock ? "tabular-nums text-warning" : "tabular-nums"}>{s.currentQuantity}</TD>
                    <TD align="right" className="tabular-nums text-xs text-muted-foreground">{s.minStock}</TD>
                    <TD align="right" className="tabular-nums text-xs">{s.targetStock}</TD>
                    <TD align="right" className="tabular-nums font-medium">+{s.suggestedQuantity}</TD>
                    <TD>
                      <Badge tone={s.basis === "history" ? "info" : "muted"}>{s.basis === "history" ? "history" : "threshold"}</Badge>
                    </TD>
                    <TD align="right" className="tabular-nums text-xs">{formatMoney(s.estimatedCost, currency)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {relevant.length > 0 ? (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-3.5 w-3.5" /> Draft a purchase order
            </CardTitle>
          </CardHeader>
          <CardContent>
            <PurchaseOrderComposer
              items={relevant.map((s) => ({
                productId: s.productId,
                name: s.productName,
                unitCost: s.estimatedCost && s.suggestedQuantity ? s.estimatedCost / s.suggestedQuantity : 0,
                suggested: s.suggestedQuantity,
              }))}
              currency={currency}
            />
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Card>
          <CardContent className="flex gap-3 p-4 text-xs leading-relaxed text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <p>
              Low-stock alerts respect your notification preferences: in-app always, email when enabled, WhatsApp when configured.
              Alerts are raised once per product until stock rises above the minimum.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-xs leading-relaxed text-muted-foreground">
            Suggested quantity = target level − stock on hand − pending purchase order quantity. Target is your maximum stock if set,
            otherwise minimum plus lead-time demand. Any order requires your approval before it is created.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
