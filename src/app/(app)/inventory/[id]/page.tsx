import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Archive, Pencil, History } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { productDetail } from "@/lib/queries";
import { MOVEMENT_LABELS, formatMoney, isLowStock, type MovementType } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { MovementForm } from "@/components/inventory/movement-form";
import { archiveProductAction } from "@/app/actions/inventory";
import { formatDate, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Product details" };
export const dynamic = "force-dynamic";

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireBusiness();
  const { id } = await params;
  const detail = await productDetail(ctx.business.id, id);
  if (!detail) notFound();

  const { product, batches, transactions } = detail;
  const currency = ctx.business.currency;
  const low = isLowStock(product.currentQuantity, product.minStock);
  const isOwner = ctx.membership.role === "owner";
  const now = new Date();

  return (
    <div>
      <PageHeader
        eyebrow={product.categoryName || "Uncategorised"}
        title={product.name}
        description={`${product.sku}${product.barcode ? ` · ${product.barcode}` : ""}${product.storageLocation ? ` · ${product.storageLocation}` : ""}`}
        actions={
          <>
            <Button asChild variant="ghost" size="sm">
              <Link href="/inventory"><ArrowLeft className="h-4 w-4" /> Inventory</Link>
            </Button>
            {isOwner ? (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/inventory/${product.id}/edit`}><Pencil className="h-4 w-4" /> Edit</Link>
                </Button>
                <form action={archiveProductAction}>
                  <input type="hidden" name="id" value={product.id} />
                  <Button type="submit" variant="outline" size="sm">
                    <Archive className="h-4 w-4" /> Archive
                  </Button>
                </form>
              </>
            ) : null}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "On hand", value: `${product.currentQuantity} ${product.unit}`, tone: low ? "text-warning" : "" },
          { label: "Stock value", value: formatMoney(product.currentQuantity * product.purchasePrice, currency) },
          { label: "Min / Max", value: `${product.minStock} / ${product.maxStock ?? "—"}` },
          { label: "Sell price", value: formatMoney(product.sellingPrice, currency) },
        ].map((stat) => (
          <div key={stat.label} className="card-surface p-4">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{stat.label}</p>
            <p className={`mt-1 text-xl font-semibold ${stat.tone}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Batches</CardTitle>
              <span className="text-[11px] text-muted-foreground">
                {product.trackExpiry ? "Expiry tracked" : "Expiry not tracked"}
              </span>
            </CardHeader>
            <CardContent className="p-0">
              {batches.length === 0 ? (
                <EmptyState title="No batches yet" description="Record a receipt to create the first batch." />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Batch</TH>
                      <TH align="right">Quantity</TH>
                      <TH>Expiry</TH>
                      <TH align="right">Unit cost</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {batches.map((b) => {
                      const expired = b.expiryDate && new Date(b.expiryDate) < now;
                      return (
                        <TR key={b.id}>
                          <TD className="font-medium">{b.batchNumber || "DEFAULT"}</TD>
                          <TD align="right" className="tabular-nums">{b.quantity} {product.unit}</TD>
                          <TD>
                            {b.expiryDate ? (
                              <span className={expired ? "text-danger" : ""}>
                                {formatDate(b.expiryDate)} {expired ? "(expired)" : ""}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TD>
                          <TD align="right" className="text-xs tabular-nums">{formatMoney(b.unitCost, currency)}</TD>
                        </TR>
                      );
                    })}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2"><History className="h-3.5 w-3.5" /> Stock ledger</CardTitle>
              <Link href={`/movements?product=${product.id}`} className="text-[11px] text-primary hover:underline">Open full history</Link>
            </CardHeader>
            <CardContent className="p-0">
              {transactions.length === 0 ? (
                <EmptyState title="No movements recorded" description="Every receipt, sale, write-off and adjustment appears here." />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Type</TH>
                      <TH align="right">Qty</TH>
                      <TH>Reference</TH>
                      <TH>By</TH>
                      <TH>When</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {transactions.map((t) => (
                      <TR key={t.id}>
                        <TD>
                          <Badge tone={t.quantity > 0 ? "success" : t.type === "damaged" || t.type === "expired" ? "danger" : "muted"}>
                            {MOVEMENT_LABELS[t.type as MovementType] ?? t.type}
                          </Badge>
                        </TD>
                        <TD align="right" className="tabular-nums">
                          <span className={t.quantity > 0 ? "text-success" : ""}>{t.quantity > 0 ? "+" : ""}{t.quantity}</span>
                        </TD>
                        <TD className="text-xs text-muted-foreground">{t.reference || "—"}</TD>
                        <TD className="text-xs text-muted-foreground">{t.userName}</TD>
                        <TD className="text-xs text-muted-foreground">{formatDateTime(t.createdAt)}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Record a movement</CardTitle>
            </CardHeader>
            <CardContent>
              <MovementForm
                productId={product.id}
                productName={product.name}
                unit={product.unit}
                trackExpiry={product.trackExpiry}
                batches={batches.map((b) => ({ id: b.id, batchNumber: b.batchNumber, quantity: b.quantity, expiryDate: b.expiryDate ? String(b.expiryDate).slice(0, 10) : null }))}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Buying details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {[
                ["Supplier", product.supplierName || "—"],
                ["Lead time", `${product.leadTimeDays} days`],
                ["Purchase price", formatMoney(product.purchasePrice, currency)],
                ["Description", product.description || "—"],
                ["Created", formatDate(product.createdAt)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 border-b border-border pb-2 last:border-0 last:pb-0">
                  <span className="text-xs text-muted-foreground">{label}</span>
                  <span className="max-w-[60%] text-right text-xs">{value}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
