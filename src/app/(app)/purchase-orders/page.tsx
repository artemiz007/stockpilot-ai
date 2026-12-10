import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { sql } from "@/lib/db";
import { formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/table";
import {
  approvePurchaseOrderAction,
  cancelPurchaseOrderAction,
  receivePurchaseOrderAction,
} from "@/app/actions/purchasing";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Purchase orders" };
export const dynamic = "force-dynamic";

export default async function PurchaseOrdersPage() {
  const ctx = await requireBusiness();
  const currency = ctx.business.currency;
  const orders = await sql<any>(
    `select po.*, s.name as supplier_name,
            (select count(*) from purchase_order_items i where i.purchase_order_id=po.id)::int as item_count
     from purchase_orders po left join suppliers s on s.id=po.supplier_id
     where po.business_id=$1
     order by case po.status when 'pending_approval' then 0 else 1 end, po.created_at desc limit 60`,
    [ctx.business.id],
  );
  const items = await sql<any>(
    `select i.purchase_order_id, i.quantity, i.unit_cost, p.name, p.unit
     from purchase_order_items i join products p on p.id=i.product_id
     join purchase_orders po on po.id=i.purchase_order_id
     where po.business_id=$1`,
    [ctx.business.id],
  );
  const itemsByOrder = items.reduce<Record<string, any[]>>((acc, item) => {
    (acc[item.purchase_order_id] ||= []).push(item);
    return acc;
  }, {});
  const isOwner = ctx.membership.role === "owner";
  const pendingCount = orders.filter((po) => po.status === "pending_approval").length;

  return (
    <div>
      <PageHeader
        title="Purchase orders"
        description="Draft reorder quantities, get owner approval, then receive stock. Nothing is ordered or paid automatically."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/low-stock">Reorder suggestions</Link>
          </Button>
        }
      />

      {isOwner && pendingCount > 0 ? (
        <div className="mb-4 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning">
          {pendingCount} order(s) wait for your approval. Open the order below and choose Approve before stock is
          received.
        </div>
      ) : null}

      {orders.length === 0 ? (
        <Card>
          <EmptyState
            title="No purchase orders yet"
            description="Create one from the low-stock page using the suggested quantities."
            action={<Button asChild size="sm"><Link href="/low-stock">View reorder suggestions</Link></Button>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((po) => (
            <Card key={po.id}>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{po.reference}</CardTitle>
                  <p className="text-[11px] text-muted-foreground">
                    {po.supplier_name || "No supplier"} · {po.item_count} item(s) · {formatDate(po.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{formatMoney(Number(po.total_amount), currency)}</span>
                  <Badge
                    tone={
                      po.status === "received" ? "success" : po.status === "cancelled" ? "muted" : po.status === "approved" ? "info" : "warning"
                    }
                  >
                    {po.status.replace("_", " ")}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {(itemsByOrder[po.id] || []).map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between px-3 py-1.5 text-xs">
                      <span>{item.name}</span>
                      <span className="text-muted-foreground">
                        {Number(item.quantity)} {item.unit} · {formatMoney(Number(item.quantity) * Number(item.unit_cost), currency)}
                      </span>
                    </li>
                  ))}
                </ul>
                {po.notes ? <p className="text-xs text-muted-foreground">Notes: {po.notes}</p> : null}
                <div className="flex flex-wrap gap-2">
                  {po.status === "pending_approval" && isOwner ? (
                    <form action={approvePurchaseOrderAction}>
                      <input type="hidden" name="id" value={po.id} />
                      <Button type="submit" size="sm">Approve</Button>
                    </form>
                  ) : null}
                  {po.status === "approved" ? (
                    <form action={receivePurchaseOrderAction}>
                      <input type="hidden" name="id" value={po.id} />
                      <Button type="submit" size="sm" variant="outline">Mark received</Button>
                    </form>
                  ) : null}
                  {["draft", "pending_approval", "approved"].includes(po.status) ? (
                    <form action={cancelPurchaseOrderAction}>
                      <input type="hidden" name="id" value={po.id} />
                      <Button type="submit" size="sm" variant="ghost">Cancel</Button>
                    </form>
                  ) : null}
                  {po.status === "pending_approval" && !isOwner ? (
                    <span className="text-[11px] text-muted-foreground">Awaiting owner approval.</span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-4 text-[11px] text-muted-foreground">
        Receiving an order records a “received” stock movement per line, attributed to you, with the PO reference.
      </p>
    </div>
  );
}
