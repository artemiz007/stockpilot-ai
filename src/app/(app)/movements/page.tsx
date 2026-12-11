import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { movementList, productList } from "@/lib/queries";
import { MOVEMENT_LABELS, type MovementType } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { QuickMovementForm } from "@/components/inventory/quick-movement";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Stock movements" };
export const dynamic = "force-dynamic";

export default async function MovementsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; product?: string; from?: string; to?: string }>;
}) {
  const ctx = await requireBusiness();
  const params = await searchParams;
  const [rows, products] = await Promise.all([
    movementList(ctx.business.id, { type: params.type, productId: params.product, from: params.from, to: params.to, limit: 150 }),
    productList(ctx.business.id, { status: "active", limit: 200 }),
  ]);

  return (
    <div>
      <PageHeader
        title="Stock movements"
        description="Every stock change is recorded here with the product, batch, user and reference. Entries are immutable."
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <Card className="mb-3 p-3">
            <form method="get" className="flex flex-wrap items-end gap-2">
              <Select name="type" defaultValue={params.type} className="w-auto min-w-[150px]">
                <option value="all">All types</option>
                {Object.entries(MOVEMENT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
              <Select name="product" defaultValue={params.product} className="w-auto min-w-[180px]">
                <option value="">All products</option>
                {products.rows.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
              <Input type="date" name="from" defaultValue={params.from} className="w-auto" aria-label="From date" />
              <Input type="date" name="to" defaultValue={params.to} className="w-auto" aria-label="To date" />
              <Button type="submit" size="sm" variant="secondary">Filter</Button>
              <Button asChild size="sm" variant="ghost"><Link href="/movements">Reset</Link></Button>
            </form>
          </Card>

          <Card className="overflow-hidden">
            {rows.length === 0 ? (
              <EmptyState title="No movements found" description="Record a receipt or sale using the form, or adjust the filters." />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>When</TH>
                    <TH>Product</TH>
                    <TH>Type</TH>
                    <TH align="right">Qty</TH>
                    <TH>Batch</TH>
                    <TH>Reference</TH>
                    <TH>User</TH>
                  </TR>
                </THead>
                <TBody>
                  {rows.map((m) => (
                    <TR key={m.id}>
                      <TD className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(m.createdAt)}</TD>
                      <TD>
                        <span className="font-medium">{m.productName}</span>
                        <span className="ml-1 text-[11px] text-muted-foreground">{m.sku}</span>
                      </TD>
                      <TD>
                        <Badge tone={m.quantity > 0 ? "success" : m.type === "damaged" || m.type === "expired" ? "danger" : "muted"}>
                          {MOVEMENT_LABELS[m.type as MovementType] ?? m.type}
                        </Badge>
                      </TD>
                      <TD align="right" className="tabular-nums">
                        <span className={m.quantity > 0 ? "text-success" : ""}>{m.quantity > 0 ? "+" : ""}{m.quantity} {m.unit}</span>
                      </TD>
                      <TD className="text-xs text-muted-foreground">{m.batchNumber || "—"}</TD>
                      <TD className="text-xs text-muted-foreground">{m.reference || "—"}</TD>
                      <TD className="text-xs text-muted-foreground">{m.userName}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Record a movement</CardTitle>
            </CardHeader>
            <CardContent>
              <QuickMovementForm
                products={products.rows.map((p) => ({ id: p.id, name: p.name, unit: p.unit, trackExpiry: p.trackExpiry, quantity: p.currentQuantity }))}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Why the ledger matters</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
              <p>Balances are recalculated from batch rows inside the same database transaction as the movement.</p>
              <p>Outbound movements consume batches FIFO by expiry, so oldest stock leaves first.</p>
              <p>Mistakes are corrected with a new adjustment — history is never rewritten.</p>
              <p>Link a receipt to your supplier reference (GRN, invoice) for easy reconciliation.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
