import "server-only";
import { transaction, sql, sqlOne, execute } from "@/lib/db";
import { allocateAcrossBatches, evaluateExpiry, isLowStock, movementDelta, round, toDateOnly, type MovementType } from "@/lib/domain";
import { notifyOwner } from "@/lib/notifications";

export const num = (value: unknown): number => (value === null || value === undefined ? 0 : Number(value));

export class StockError extends Error {
  code: "insufficient" | "invalid" | "not_found";
  constructor(message: string, code: "insufficient" | "invalid" | "not_found" = "invalid") {
    super(message);
    this.code = code;
  }
}

export type MovementInput = {
  businessId: string;
  userId: string;
  productId: string;
  type: MovementType;
  quantity: number;
  unitCost?: number;
  batchId?: string | null;
  batchNumber?: string | null;
  expiryDate?: string | null;
  manufacturedOn?: string | null;
  reference?: string | null;
  notes?: string | null;
};

export type MovementResult = {
  transactionIds: string[];
  newQuantity: number;
  lowStock: boolean;
  allocations: { batchId: string; quantity: number }[];
};

/**
 * Apply a stock movement atomically.
 * - Locks the product row, writes immutable transaction rows, recomputes balances.
 * - Outbound movements consume batches FIFO by expiry date.
 * - Rejects movements that would drive stock negative.
 */
export async function recordMovement(input: MovementInput): Promise<MovementResult> {
  const delta = movementDelta(input.type, input.quantity);
  if (delta === 0) throw new StockError("Quantity cannot be zero");

  const result = await transaction(async (tx) => {
    const productRes = await tx.query<any>(
      `select id, name, track_expiry, purchase_price, current_quantity from products
       where id = $1 and business_id = $2 and deleted_at is null for update`,
      [input.productId, input.businessId],
    );
    const product = productRes.rows[0];
    if (!product) throw new StockError("Product not found", "not_found");

    const txIds: string[] = [];
    const allocations: { batchId: string; quantity: number }[] = [];

    const insertTx = async (batchId: string | null, qty: number, unitCost: number) => {
      const res = await tx.query<{ id: string }>(
        `insert into stock_transactions (business_id, product_id, batch_id, type, quantity, unit_cost, reference, notes, user_id)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
        [
          input.businessId,
          input.productId,
          batchId,
          input.type,
          qty,
          unitCost,
          input.reference?.trim() || null,
          input.notes?.trim() || null,
          input.userId,
        ],
      );
      txIds.push(res.rows[0].id);
    };

    if (delta > 0) {
      // inbound: into the requested batch, or the product's default batch
      let batchId = input.batchId || null;
      if (batchId) {
        const batch = await tx.query<any>(
          `select id from inventory_batches where id=$1 and product_id=$2 for update`,
          [batchId, input.productId],
        );
        if (!batch.rows[0]) throw new StockError("Batch not found", "not_found");
        await tx.query(
          `update inventory_batches set quantity = quantity + $2, updated_at = now(),
             expiry_date = coalesce(expiry_date, $3), manufactured_on = coalesce(manufactured_on, $4),
             unit_cost = case when $5 > 0 then $5 else unit_cost end
           where id = $1`,
          [batchId, delta, input.expiryDate || null, input.manufacturedOn || null, num(input.unitCost)],
        );
      } else if (input.batchNumber || input.expiryDate) {
        const batchNumber = input.batchNumber?.trim() || `B-${toDateOnly(new Date()).replace(/-/g, "")}-${Date.now().toString().slice(-5)}`;
        const upsert = await tx.query<{ id: string }>(
          `insert into inventory_batches (business_id, product_id, batch_number, quantity, unit_cost, expiry_date, manufactured_on)
           values ($1,$2,$3,$4,$5,$6,$7)
           on conflict (product_id, batch_number) do update set
             quantity = inventory_batches.quantity + excluded.quantity,
             expiry_date = coalesce(inventory_batches.expiry_date, excluded.expiry_date),
             unit_cost = case when excluded.unit_cost > 0 then excluded.unit_cost else inventory_batches.unit_cost end,
             updated_at = now()
           returning id`,
          [
            input.businessId,
            input.productId,
            batchNumber,
            delta,
            num(input.unitCost) || num(product.purchase_price),
            input.expiryDate || null,
            input.manufacturedOn || null,
          ],
        );
        batchId = upsert.rows[0].id;
      } else {
        const def = await tx.query<{ id: string }>(
          `insert into inventory_batches (business_id, product_id, batch_number, quantity, unit_cost)
           values ($1,$2,'DEFAULT',$3,$4)
           on conflict (product_id, batch_number) do update set quantity = inventory_batches.quantity + excluded.quantity, updated_at = now()
           returning id`,
          [input.businessId, input.productId, delta, num(input.unitCost) || num(product.purchase_price)],
        );
        batchId = def.rows[0].id;
      }
      allocations.push({ batchId: batchId!, quantity: delta });
      await insertTx(batchId, delta, num(input.unitCost) || num(product.purchase_price));
    } else {
      // outbound: specific batch or FIFO across batches
      const required = Math.abs(delta);
      if (input.batchId) {
        const batchRes = await tx.query<any>(
          `select id, quantity, unit_cost from inventory_batches where id=$1 and product_id=$2 for update`,
          [input.batchId, input.productId],
        );
        const batch = batchRes.rows[0];
        if (!batch) throw new StockError("Batch not found", "not_found");
        if (num(batch.quantity) < required) {
          throw new StockError(`Only ${num(batch.quantity)} units available in this batch`, "insufficient");
        }
        await tx.query(`update inventory_batches set quantity = quantity - $2, updated_at = now() where id=$1`, [input.batchId, required]);
        allocations.push({ batchId: input.batchId, quantity: required });
        await insertTx(input.batchId, -required, num(batch.unit_cost) || num(product.purchase_price));
      } else {
        const batchRes = await tx.query<any>(
          `select id, quantity, unit_cost, expiry_date, created_at from inventory_batches
           where product_id=$1 and quantity > 0 order by expiry_date nulls last, created_at asc for update`,
          [input.productId],
        );
        const available = batchRes.rows.reduce((sum, b) => sum + num(b.quantity), 0);
        if (available < required) {
          throw new StockError(`Insufficient stock: ${available} available, ${required} requested`, "insufficient");
        }
        const { allocations: picked } = allocateAcrossBatches(
          batchRes.rows.map((b) => ({ ...b, quantity: num(b.quantity) })),
          required,
        );
        for (const pick of picked) {
          await tx.query(`update inventory_batches set quantity = quantity - $2, updated_at = now() where id=$1`, [
            pick.batch.id,
            pick.quantity,
          ]);
          allocations.push({ batchId: pick.batch.id, quantity: pick.quantity });
          await insertTx(pick.batch.id, -pick.quantity, num(pick.batch.unit_cost) || num(product.purchase_price));
        }
      }
    }

    const total = await tx.query<{ qty: string }>(
      `select coalesce(sum(quantity),0)::text as qty from inventory_batches where product_id = $1`,
      [input.productId],
    );
    const newQuantity = num(total.rows[0]?.qty);
    await tx.query(`update products set current_quantity = $2, updated_at = now() where id = $1`, [
      input.productId,
      newQuantity,
    ]);

    return { transactionIds: txIds, newQuantity, allocations };
  });

  const lowStock = await refreshLowStockAlert(input.businessId, input.productId);
  return { ...result, lowStock };
}

/** Open or resolve the low-stock alert for a product, notifying the owner once per occurrence. */
export async function refreshLowStockAlert(businessId: string, productId: string): Promise<boolean> {
  const product = await sqlOne<any>(
    `select id, name, sku, current_quantity, min_stock, unit from products where id=$1 and business_id=$2`,
    [productId, businessId],
  );
  if (!product) return false;
  const low = isLowStock(num(product.current_quantity), num(product.min_stock));

  if (!low) {
    await execute(
      `update stock_alerts set status='resolved', resolved_at=now() where business_id=$1 and product_id=$2 and type='low_stock' and status <> 'resolved'`,
      [businessId, productId],
    );
    return false;
  }

  const existing = await sqlOne<any>(
    `select id, status, notified_at from stock_alerts where business_id=$1 and dedupe_key=$2`,
    [businessId, `low_stock:${productId}`],
  );

  if (existing && existing.status !== "resolved" && existing.notified_at) return true;

  await sql(
    `insert into stock_alerts (business_id, product_id, type, severity, dedupe_key, message, status, notified_at)
     values ($1,$2,'low_stock','warning',$3,$4,'open',now())
     on conflict (business_id, dedupe_key) do update set
       status='open', notified_at=now(), resolved_at=null, message=excluded.message, created_at=now()`,
    [
      businessId,
      productId,
      `low_stock:${productId}`,
      `${product.name} (${product.sku}) is at ${round(num(product.current_quantity), 2)} ${product.unit} — minimum is ${round(num(product.min_stock), 2)}.`,
    ],
  );

  await notifyOwner(businessId, {
    category: "low_stock",
    title: `Low stock: ${product.name}`,
    body: `${product.name} (${product.sku}) is down to ${round(num(product.current_quantity), 2)} ${product.unit}. Your minimum level is ${round(num(product.min_stock), 2)}.\n\nOpen StockPilot AI → Low stock to review reorder suggestions.`,
  });

  return true;
}

/**
 * Evaluate every batch with an expiry date against the business's alert ladder.
 * Creates at most one alert per batch per threshold, so notifications never duplicate.
 */
export async function runExpiryScan(
  businessId: string,
  now: Date = new Date(),
): Promise<{ expired: number; expiring: number; created: { title: string; body: string }[] }> {
  const prefs = await sqlOne<any>(`select expiry_alert_days from notification_preferences where business_id=$1`, [businessId]);
  const ladder: number[] = Array.isArray(prefs?.expiry_alert_days) ? prefs.expiry_alert_days.map(Number) : [30, 14, 7, 3, 0];

  const rows = await sql<any>(
    `select b.id as batch_id, b.batch_number, b.quantity, b.expiry_date, p.id as product_id, p.name, p.sku, p.unit
     from inventory_batches b join products p on p.id = b.product_id
     where b.business_id = $1 and b.expiry_date is not null and b.quantity > 0
       and p.deleted_at is null and p.track_expiry = true
       and b.expiry_date <= (current_date + interval '365 days')`,
    [businessId],
  );

  let expired = 0;
  let expiring = 0;
  const created: { title: string; body: string }[] = [];

  for (const row of rows) {
    const evaluation = evaluateExpiry(row.expiry_date, ladder, now);
    if (evaluation.kind === "none") continue;

    if (evaluation.kind === "expired") {
      expired++;
      const key = `expired:${row.batch_id}`;
      const insert = await insertAlertOnce(businessId, row.product_id, row.batch_id, "expired", "critical", key, null,
        `${row.name} batch ${row.batch_number || "-"} expired ${Math.abs(evaluation.daysRemaining)} day(s) ago — ${round(num(row.quantity), 2)} ${row.unit} at risk.`);
      if (insert) created.push({
        title: `Expired stock: ${row.name}`,
        body: `${round(num(row.quantity), 2)} ${row.unit} of ${row.name} (batch ${row.batch_number || "-"}) expired on ${toDateOnly(row.expiry_date)}.`,
      });
      continue;
    }

    expiring++;
    const key = `expiring:${row.batch_id}:${evaluation.thresholdDays}`;
    const insert = await insertAlertOnce(businessId, row.product_id, row.batch_id, "expiring",
      evaluation.daysRemaining <= 3 ? "critical" : "warning", key, evaluation.thresholdDays,
      `${row.name} batch ${row.batch_number || "-"} expires in ${evaluation.daysRemaining} day(s) — ${round(num(row.quantity), 2)} ${row.unit}.`);
    if (insert) created.push({
      title: `Expiring in ${evaluation.daysRemaining} day(s): ${row.name}`,
      body: `${round(num(row.quantity), 2)} ${row.unit} of ${row.name} expires on ${toDateOnly(row.expiry_date)}.`,
    });
  }

  // resolve alerts for batches that were consumed or extended
  await execute(
    `update stock_alerts a set status='resolved', resolved_at=now()
     where a.business_id=$1 and a.type in ('expiring','expired') and a.status <> 'resolved'
       and not exists (
         select 1 from inventory_batches b where b.id = a.batch_id and b.quantity > 0
           and b.expiry_date is not null and b.expiry_date <= (current_date + interval '365 days')
       )`,
    [businessId],
  );

  return { expired, expiring, created };
}

async function insertAlertOnce(
  businessId: string,
  productId: string,
  batchId: string,
  type: "expiring" | "expired",
  severity: string,
  dedupeKey: string,
  thresholdDays: number | null,
  message: string,
): Promise<boolean> {
  const res = await sql<{ id: string }>(
    `insert into stock_alerts (business_id, product_id, batch_id, type, severity, dedupe_key, threshold_days, message, status, notified_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,'open',now())
     on conflict (business_id, dedupe_key) do nothing
     returning id`,
    [businessId, productId, batchId, type, severity, dedupeKey, thresholdDays, message],
  );
  return res.length > 0;
}

export async function resolveAlert(businessId: string, alertId: string): Promise<void> {
  await execute(
    `update stock_alerts set status='resolved', resolved_at=now() where id=$1 and business_id=$2`,
    [alertId, businessId],
  );
}

export async function acknowledgeAlert(businessId: string, alertId: string): Promise<void> {
  await execute(
    `update stock_alerts set status='acknowledged' where id=$1 and business_id=$2 and status='open'`,
    [alertId, businessId],
  );
}

/** Batches at or past expiry for the dashboard, with value at risk. */
export async function expiryOverview(businessId: string) {
  const rows = await sql<any>(
    `select b.id, b.batch_number, b.quantity, b.expiry_date, b.unit_cost, p.id as product_id, p.name, p.sku, p.unit,
            (b.expiry_date - current_date) as days_remaining
     from inventory_batches b join products p on p.id = b.product_id
     where b.business_id=$1 and b.expiry_date is not null and b.quantity > 0 and p.track_expiry = true
       and p.deleted_at is null
     order by b.expiry_date asc limit 200`,
    [businessId],
  );
  const today = new Date();
  const buckets = { expired: [] as any[], d3: [] as any[], d7: [] as any[], d30: [] as any[] };
  for (const row of rows) {
    const days = Number(row.days_remaining);
    const item = {
      id: row.id,
      productId: row.product_id,
      name: row.name,
      sku: row.sku,
      unit: row.unit,
      batchNumber: row.batch_number,
      quantity: num(row.quantity),
      expiryDate: toDateOnly(row.expiry_date),
      daysRemaining: days,
      value: round(num(row.quantity) * num(row.unit_cost), 2),
    };
    if (days < 0) buckets.expired.push(item);
    else if (days <= 3) buckets.d3.push(item);
    else if (days <= 7) buckets.d7.push(item);
    else if (days <= 30) buckets.d30.push(item);
  }
  const atRiskValue = round([...buckets.expired, ...buckets.d3, ...buckets.d7, ...buckets.d30].reduce((s, i) => s + i.value, 0), 2);
  void today;
  return { ...buckets, atRiskValue };
}
