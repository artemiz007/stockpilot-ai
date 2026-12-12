"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { sql, sqlOne, execute, transaction } from "@/lib/db";
import { audit } from "@/lib/audit";
import { recordMovement } from "@/lib/inventory";

type Result = { error?: string; ok?: boolean; message?: string };

export async function createPurchaseOrderAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  if (ctx.entitlements.access !== "full") return { error: "Your subscription is inactive — activate a plan to create purchase orders." };

  const supplierId = String(formData.get("supplierId") || "") || null;
  const notes = String(formData.get("notes") || "").trim();
  const items: { productId: string; quantity: number }[] = [];

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty_")) continue;
    const quantity = Number(value);
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    items.push({ productId: key.slice(4), quantity });
  }
  if (items.length === 0) return { error: "Enter a quantity for at least one product." };

  const reference = `PO-${Date.now().toString().slice(-8)}`;
  const created = await transaction(async (tx) => {
    let total = 0;
    const rows: { productId: string; quantity: number; unitCost: number }[] = [];
    for (const item of items) {
      const product = await tx.query<any>(
        `select id, purchase_price from products where id=$1 and business_id=$2 and deleted_at is null`,
        [item.productId, ctx.business.id],
      );
      if (!product.rows[0]) continue;
      const unitCost = Number(product.rows[0].purchase_price) || 0;
      total += unitCost * item.quantity;
      rows.push({ ...item, unitCost });
    }
    if (rows.length === 0) throw new Error("None of the selected products exist");

    const po = await tx.query<{ id: string }>(
      `insert into purchase_orders (business_id, supplier_id, reference, status, notes, total_amount, created_by)
       values ($1,$2,$3,'pending_approval',$4,$5,$6) returning id`,
      [ctx.business.id, supplierId, reference, notes || null, total, ctx.user.id],
    );
    const poId = po.rows[0].id;
    for (const row of rows) {
      await tx.query(
        `insert into purchase_order_items (purchase_order_id, product_id, quantity, unit_cost) values ($1,$2,$3,$4)`,
        [poId, row.productId, row.quantity, row.unitCost],
      );
    }
    return { id: poId, count: rows.length, total };
  });

  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "purchase_order.created",
    entity: "purchase_order",
    entityId: created.id,
    metadata: { items: created.count, total: created.total },
  });
  revalidatePath("/purchase-orders");
  revalidatePath("/low-stock");
  return { ok: true, message: `Draft ${reference} created with ${created.count} ${created.count === 1 ? "item" : "items"}, pending your approval.` };
}

export async function approvePurchaseOrderAction(formData: FormData): Promise<void> {
  const ctx = await requireBusiness();
  if (ctx.membership.role !== "owner") redirect("/purchase-orders?error=owner_only");
  const id = String(formData.get("id") || "");
  await execute(
    `update purchase_orders set status='approved', approved_by=$3, updated_at=now()
     where id=$1 and business_id=$2 and status='pending_approval'`,
    [id, ctx.business.id, ctx.user.id],
  );
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "purchase_order.approved",
    entity: "purchase_order",
    entityId: id,
  });
  revalidatePath("/purchase-orders");
}

export async function receivePurchaseOrderAction(formData: FormData): Promise<void> {
  const ctx = await requireBusiness();
  if (ctx.entitlements.access !== "full") redirect("/purchase-orders?error=subscription");
  const id = String(formData.get("id") || "");

  const po = await sqlOne<any>(
    `select id, reference, status from purchase_orders where id=$1 and business_id=$2`,
    [id, ctx.business.id],
  );
  if (!po || po.status !== "approved") redirect("/purchase-orders?error=state");

  const items = await sql<any>(
    `select product_id, quantity, unit_cost from purchase_order_items where purchase_order_id=$1`,
    [id],
  );

  for (const item of items) {
    await recordMovement({
      businessId: ctx.business.id,
      userId: ctx.user.id,
      productId: item.product_id,
      type: "received",
      quantity: Number(item.quantity),
      unitCost: Number(item.unit_cost),
      reference: po.reference,
      notes: "Received against purchase order",
    });
  }

  await execute(
    `update purchase_orders set status='received', updated_at=now() where id=$1 and business_id=$2 and status='approved'`,
    [id, ctx.business.id],
  );
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "purchase_order.received",
    entity: "purchase_order",
    entityId: id,
    metadata: { items: items.length },
  });
  revalidatePath("/purchase-orders");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
}

export async function cancelPurchaseOrderAction(formData: FormData): Promise<void> {
  const ctx = await requireBusiness();
  const id = String(formData.get("id") || "");
  await execute(
    `update purchase_orders set status='cancelled', updated_at=now() where id=$1 and business_id=$2 and status in ('draft','pending_approval','approved')`,
    [id, ctx.business.id],
  );
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "purchase_order.cancelled",
    entity: "purchase_order",
    entityId: id,
  });
  revalidatePath("/purchase-orders");
}
