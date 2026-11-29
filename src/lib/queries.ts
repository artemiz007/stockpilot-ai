import "server-only";
import { sql, sqlOne } from "@/lib/db";
import { isLowStock, round, suggestReorder, type ReorderSuggestion } from "@/lib/domain";
import { num } from "@/lib/inventory";

export type DateRange = { from: string; to: string };

export function defaultRange(days = 30): DateRange {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

export async function dashboardStats(businessId: string) {
  const [totals] = await sql<any>(
    `select count(*)::int as products,
            coalesce(sum(current_quantity),0)::text as total_quantity,
            coalesce(sum(current_quantity * purchase_price),0)::text as stock_value,
            count(*) filter (where min_stock > 0 and current_quantity <= min_stock)::int as low_stock,
            count(*) filter (where track_expiry)::int as tracked_expiry
     from products where business_id=$1 and deleted_at is null and status='active'`,
    [businessId],
  );

  const [expiry] = await sql<any>(
    `select
       coalesce(sum(b.quantity) filter (where b.expiry_date < current_date),0)::text as expired_qty,
       coalesce(sum(b.quantity * b.unit_cost) filter (where b.expiry_date < current_date),0)::text as expired_value,
       coalesce(sum(b.quantity) filter (where b.expiry_date >= current_date and b.expiry_date <= current_date + 7),0)::text as expiring7_qty,
       coalesce(sum(b.quantity) filter (where b.expiry_date >= current_date and b.expiry_date <= current_date + 30),0)::text as expiring30_qty,
       coalesce(sum(b.quantity * b.unit_cost) filter (where b.expiry_date >= current_date and b.expiry_date <= current_date + 30),0)::text as expiring30_value,
       count(distinct p.id) filter (where b.expiry_date >= current_date and b.expiry_date <= current_date + 30)::int as expiring_products
     from inventory_batches b join products p on p.id=b.product_id
     where b.business_id=$1 and b.quantity > 0 and b.expiry_date is not null and p.deleted_at is null`,
    [businessId],
  );

  const [movement] = await sql<any>(
    `select coalesce(sum(quantity) filter (where type in ('received','return')),0)::text as inbound_30,
            coalesce(abs(sum(quantity) filter (where type in ('sold','issued'))),0)::text as outbound_30,
            count(*)::int as transactions_30
     from stock_transactions where business_id=$1 and created_at >= now() - interval '30 days'`,
    [businessId],
  );

  const [waste] = await sql<any>(
    `select coalesce(sum(abs(quantity) * unit_cost),0)::text as waste_value_30,
            coalesce(abs(sum(quantity)),0)::text as waste_qty_30
     from stock_transactions where business_id=$1 and type in ('damaged','expired')
       and created_at >= now() - interval '30 days'`,
    [businessId],
  );

  const [openAlerts] = await sql<any>(
    `select count(*) filter (where type='low_stock')::int as low_stock_alerts,
            count(*) filter (where type='expiring')::int as expiring_alerts
     from stock_alerts where business_id=$1 and status='open'`,
    [businessId],
  );

  return {
    products: Number(totals?.products ?? 0),
    totalQuantity: round(num(totals?.total_quantity), 2),
    stockValue: round(num(totals?.stock_value), 2),
    lowStock: Number(totals?.low_stock ?? 0),
    trackedExpiry: Number(totals?.tracked_expiry ?? 0),
    expiredQty: round(num(expiry?.expired_qty), 2),
    expiredValue: round(num(expiry?.expired_value), 2),
    expiring7Qty: round(num(expiry?.expiring7_qty), 2),
    expiring30Qty: round(num(expiry?.expiring30_qty), 2),
    expiring30Value: round(num(expiry?.expiring30_value), 2),
    expiringProducts: Number(expiry?.expiring_products ?? 0),
    inbound30: round(num(movement?.inbound_30), 2),
    outbound30: round(num(movement?.outbound_30), 2),
    transactions30: Number(movement?.transactions_30 ?? 0),
    wasteValue30: round(num(waste?.waste_value_30), 2),
    wasteQty30: round(num(waste?.waste_qty_30), 2),
    lowStockAlerts: Number(openAlerts?.low_stock_alerts ?? 0),
    expiringAlerts: Number(openAlerts?.expiring_alerts ?? 0),
  };
}

export async function lowStockProducts(businessId: string) {
  const rows = await sql<any>(
    `select p.id, p.name, p.sku, p.unit, p.current_quantity, p.min_stock, p.max_stock, p.purchase_price,
            coalesce(s.lead_time_days, 3)::int as lead_time_days, s.name as supplier_name,
            p.current_quantity <= 0 as out_of_stock
     from products p left join suppliers s on s.id = p.supplier_id
     where p.business_id=$1 and p.deleted_at is null and p.status='active' and p.min_stock > 0
       and p.current_quantity <= p.min_stock
     order by (p.current_quantity - p.min_stock) asc limit 100`,
    [businessId],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    sku: r.sku,
    unit: r.unit,
    currentQuantity: num(r.current_quantity),
    minStock: num(r.min_stock),
    purchasePrice: num(r.purchase_price),
    leadTimeDays: Number(r.lead_time_days ?? 3),
    supplierName: r.supplier_name,
    outOfStock: Boolean(r.out_of_stock),
  }));
}

/** Average daily outbound usage per product over the last N days, from real transactions. */
export async function usageRates(businessId: string, days = 30): Promise<Map<string, number>> {
  const rows = await sql<any>(
    `select product_id, coalesce(abs(sum(quantity) filter (where type in ('sold','issued','damaged','expired'))),0)::text as used
     from stock_transactions where business_id=$1 and created_at >= now() - ($2 || ' days')::interval
     group by product_id`,
    [businessId, String(days)],
  );
  const map = new Map<string, number>();
  for (const row of rows) map.set(row.product_id, num(row.used) / Math.max(1, days));
  return map;
}

export async function pendingPurchaseQuantities(businessId: string): Promise<Map<string, number>> {
  const rows = await sql<any>(
    `select poi.product_id, coalesce(sum(poi.quantity),0)::text as qty
     from purchase_order_items poi join purchase_orders po on po.id = poi.purchase_order_id
     where po.business_id=$1 and po.status in ('draft','pending_approval','approved')
     group by poi.product_id`,
    [businessId],
  );
  const map = new Map<string, number>();
  for (const row of rows) map.set(row.product_id, num(row.qty));
  return map;
}

/** Reorder suggestions across all low-stock products (or all products when includeHealthy). */
export async function reorderSuggestions(businessId: string, includeHealthy = false): Promise<ReorderSuggestion[]> {
  const [products, usage, pending] = await Promise.all([
    sql<any>(
      `select p.id, p.name, p.sku, p.unit, p.current_quantity, p.min_stock, p.max_stock, p.purchase_price,
              coalesce(s.lead_time_days, 3)::int as lead_time_days
       from products p left join suppliers s on s.id = p.supplier_id
       where p.business_id=$1 and p.deleted_at is null and p.status='active'
       order by p.name asc limit 2000`,
      [businessId],
    ),
    usageRates(businessId),
    pendingPurchaseQuantities(businessId),
  ]);

  const suggestions: ReorderSuggestion[] = [];
  for (const p of products) {
    const current = num(p.current_quantity);
    const min = num(p.min_stock);
    const avg = usage.get(p.id) ?? 0;
    const low = isLowStock(current, min);
    const soonOut = avg > 0 && current / avg <= Number(p.lead_time_days || 3);
    if (!includeHealthy && !low && !soonOut) continue;
    const suggestion = suggestReorder({
      productId: p.id,
      productName: p.name,
      currentQuantity: current,
      minStock: min,
      maxStock: p.max_stock === null ? null : num(p.max_stock),
      avgDailyUsage: avg,
      leadTimeDays: Number(p.lead_time_days || 3),
      pendingOnOrder: pending.get(p.id) ?? 0,
      unitCost: num(p.purchase_price),
    });
    if (suggestion.suggestedQuantity > 0 || low) suggestions.push(suggestion);
  }
  return suggestions.sort((a, b) => b.suggestedQuantity - a.suggestedQuantity);
}

export async function categoryDistribution(businessId: string) {
  const rows = await sql<any>(
    `select coalesce(c.name,'Uncategorised') as name,
            count(p.id)::int as products,
            coalesce(sum(p.current_quantity * p.purchase_price),0)::text as value
     from products p left join product_categories c on c.id = p.category_id
     where p.business_id=$1 and p.deleted_at is null
     group by 1 order by products desc limit 10`,
    [businessId],
  );
  return rows.map((r) => ({ name: r.name, products: Number(r.products), value: round(num(r.value), 2) }));
}

export async function monthlyActivity(businessId: string, months = 6) {
  const rows = await sql<any>(
    `select to_char(date_trunc('month', created_at), 'Mon') as month,
            date_trunc('month', created_at) as bucket,
            coalesce(sum(quantity) filter (where type in ('received','return')),0)::text as inbound,
            coalesce(abs(sum(quantity) filter (where type in ('sold','issued'))),0)::text as outbound,
            coalesce(abs(sum(quantity) filter (where type in ('damaged','expired'))),0)::text as wastage
     from stock_transactions
     where business_id=$1 and created_at >= date_trunc('month', current_date) - ($2 || ' months')::interval
     group by 1,2 order by 2 asc`,
    [businessId, String(months - 1)],
  );
  return rows.map((r) => ({
    month: r.month,
    inbound: round(num(r.inbound), 2),
    outbound: round(num(r.outbound), 2),
    wastage: round(num(r.wastage), 2),
  }));
}

export async function topWastage(businessId: string, limit = 8) {
  const rows = await sql<any>(
    `select p.id, p.name, p.unit,
            coalesce(sum(abs(t.quantity)),0)::text as qty,
            coalesce(sum(abs(t.quantity) * t.unit_cost),0)::text as value
     from stock_transactions t join products p on p.id = t.product_id
     where t.business_id=$1 and t.type in ('damaged','expired') and t.created_at >= now() - interval '90 days'
     group by p.id, p.name, p.unit order by value desc limit $2`,
    [businessId, limit],
  );
  return rows.map((r) => ({ id: r.id, name: r.name, unit: r.unit, quantity: round(num(r.qty), 2), value: round(num(r.value), 2) }));
}

export async function recentMovements(businessId: string, limit = 8) {
  const rows = await sql<any>(
    `select t.id, t.type, t.quantity, t.unit_cost, t.reference, t.created_at,
            p.name as product_name, p.unit, u.full_name as user_name
     from stock_transactions t join products p on p.id = t.product_id
     left join users u on u.id = t.user_id
     where t.business_id=$1 order by t.created_at desc limit $2`,
    [businessId, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    quantity: num(r.quantity),
    productName: r.product_name,
    unit: r.unit,
    reference: r.reference,
    userName: r.user_name || "system",
    createdAt: r.created_at,
  }));
}

export async function productList(
  businessId: string,
  filters: { search?: string; categoryId?: string; status?: string; lowOnly?: boolean; expiringOnly?: boolean; limit?: number; offset?: number },
) {
  const params: any[] = [businessId];
  const where: string[] = ["p.business_id = $1", "p.deleted_at is null"];
  if (filters.search) {
    params.push(`%${filters.search.toLowerCase()}%`);
    where.push(`(lower(p.name) like $${params.length} or lower(p.sku) like $${params.length} or lower(coalesce(p.barcode,'')) like $${params.length})`);
  }
  if (filters.categoryId) {
    params.push(filters.categoryId);
    where.push(`p.category_id = $${params.length}`);
  }
  if (filters.status && filters.status !== "all") {
    params.push(filters.status);
    where.push(`p.status = $${params.length}`);
  }
  if (filters.lowOnly) where.push(`p.min_stock > 0 and p.current_quantity <= p.min_stock`);
  if (filters.expiringOnly) {
    where.push(`exists (select 1 from inventory_batches b where b.product_id=p.id and b.quantity > 0 and b.expiry_date is not null and b.expiry_date <= current_date + 30)`);
  }
  const limit = Math.min(filters.limit ?? 50, 200);
  params.push(limit, filters.offset ?? 0);
  const rows = await sql<any>(
    `select p.*, c.name as category_name, s.name as supplier_name,
            (select min(b.expiry_date) from inventory_batches b where b.product_id=p.id and b.quantity>0) as nearest_expiry,
            (select count(*) from inventory_batches b where b.product_id=p.id and b.quantity>0)::int as batch_count
     from products p left join product_categories c on c.id=p.category_id left join suppliers s on s.id=p.supplier_id
     where ${where.join(" and ")}
     order by p.name asc limit $${params.length - 1} offset $${params.length}`,
    params,
  );
  const [count] = await sql<any>(
    `select count(*)::int as total from products p where ${where.join(" and ")}`,
    params.slice(0, params.length - 2),
  );
  return {
    rows: rows.map((r) => ({
      id: r.id,
      name: r.name,
      sku: r.sku,
      barcode: r.barcode,
      categoryId: r.category_id,
      categoryName: r.category_name,
      supplierName: r.supplier_name,
      unit: r.unit,
      purchasePrice: num(r.purchase_price),
      sellingPrice: num(r.selling_price),
      currentQuantity: num(r.current_quantity),
      minStock: num(r.min_stock),
      maxStock: r.max_stock === null ? null : num(r.max_stock),
      trackExpiry: r.track_expiry,
      storageLocation: r.storage_location,
      imageUrl: r.image_url,
      status: r.status,
      nearestExpiry: r.nearest_expiry,
      batchCount: Number(r.batch_count ?? 0),
      low: isLowStock(num(r.current_quantity), num(r.min_stock)),
    })),
    total: Number(count?.total ?? 0),
  };
}

export async function productDetail(businessId: string, productId: string) {
  const product = await sqlOne<any>(
    `select p.*, c.name as category_name, s.name as supplier_name, s.lead_time_days
     from products p left join product_categories c on c.id=p.category_id left join suppliers s on s.id=p.supplier_id
     where p.id=$1 and p.business_id=$2 and p.deleted_at is null`,
    [productId, businessId],
  );
  if (!product) return null;
  const batches = await sql<any>(
    `select id, batch_number, quantity, unit_cost, manufactured_on, expiry_date, created_at
     from inventory_batches where product_id=$1 order by expiry_date nulls last, created_at asc`,
    [productId],
  );
  const transactions = await sql<any>(
    `select t.id, t.type, t.quantity, t.unit_cost, t.reference, t.notes, t.created_at, u.full_name as user_name
     from stock_transactions t left join users u on u.id=t.user_id
     where t.product_id=$1 order by t.created_at desc limit 50`,
    [productId],
  );
  return {
    product: {
      id: product.id,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      description: product.description,
      categoryId: product.category_id,
      categoryName: product.category_name,
      supplierId: product.supplier_id,
      supplierName: product.supplier_name,
      leadTimeDays: Number(product.lead_time_days ?? 3),
      unit: product.unit,
      purchasePrice: num(product.purchase_price),
      sellingPrice: num(product.selling_price),
      currentQuantity: num(product.current_quantity),
      minStock: num(product.min_stock),
      maxStock: product.max_stock === null ? null : num(product.max_stock),
      trackExpiry: Boolean(product.track_expiry),
      storageLocation: product.storage_location,
      imageUrl: product.image_url,
      status: product.status,
      createdAt: product.created_at,
    },
    batches: batches.map((b) => ({
      id: b.id,
      batchNumber: b.batch_number,
      quantity: num(b.quantity),
      unitCost: num(b.unit_cost),
      manufacturedOn: b.manufactured_on,
      expiryDate: b.expiry_date,
      createdAt: b.created_at,
    })),
    transactions: transactions.map((t) => ({
      id: t.id,
      type: t.type,
      quantity: num(t.quantity),
      unitCost: num(t.unit_cost),
      reference: t.reference,
      notes: t.notes,
      userName: t.user_name || "system",
      createdAt: t.created_at,
    })),
  };
}

export async function openAlerts(businessId: string, type?: "low_stock" | "expiring" | "expired") {
  const params: any[] = [businessId];
  let filter = "";
  if (type) {
    params.push(type);
    filter = ` and a.type = $${params.length}`;
  }
  const rows = await sql<any>(
    `select a.id, a.type, a.severity, a.message, a.status, a.created_at, a.threshold_days,
            p.name as product_name, p.sku, b.batch_number, b.expiry_date
     from stock_alerts a left join products p on p.id=a.product_id left join inventory_batches b on b.id=a.batch_id
     where a.business_id=$1 and a.status='open'${filter}
     order by case a.severity when 'critical' then 0 when 'warning' then 1 else 2 end, a.created_at desc limit 200`,
    params,
  );
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    severity: r.severity,
    message: r.message,
    status: r.status,
    thresholdDays: r.threshold_days,
    productName: r.product_name,
    sku: r.sku,
    batchNumber: r.batch_number,
    expiryDate: r.expiry_date,
    createdAt: r.created_at,
  }));
}

export async function movementList(
  businessId: string,
  filters: { type?: string; productId?: string; from?: string; to?: string; limit?: number },
) {
  const params: any[] = [businessId];
  const where = ["t.business_id = $1"];
  if (filters.type && filters.type !== "all") {
    params.push(filters.type);
    where.push(`t.type = $${params.length}`);
  }
  if (filters.productId) {
    params.push(filters.productId);
    where.push(`t.product_id = $${params.length}`);
  }
  if (filters.from) {
    params.push(filters.from);
    where.push(`t.created_at >= $${params.length}::date`);
  }
  if (filters.to) {
    params.push(filters.to);
    where.push(`t.created_at < ($${params.length}::date + interval '1 day')`);
  }
  params.push(Math.min(filters.limit ?? 100, 500));
  const rows = await sql<any>(
    `select t.id, t.type, t.quantity, t.unit_cost, t.reference, t.notes, t.created_at,
            p.name as product_name, p.sku, p.unit, b.batch_number, u.full_name as user_name
     from stock_transactions t join products p on p.id=t.product_id
     left join inventory_batches b on b.id=t.batch_id left join users u on u.id=t.user_id
     where ${where.join(" and ")} order by t.created_at desc limit $${params.length}`,
    params,
  );
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    quantity: num(r.quantity),
    unitCost: num(r.unit_cost),
    reference: r.reference,
    notes: r.notes,
    productName: r.product_name,
    sku: r.sku,
    unit: r.unit,
    batchNumber: r.batch_number,
    userName: r.user_name || "system",
    createdAt: r.created_at,
  }));
}

export async function categories(businessId: string) {
  return sql<{ id: string; name: string }>(`select id, name from product_categories where business_id=$1 order by name`, [businessId]);
}

export async function suppliers(businessId: string) {
  return sql<any>(
    `select id, name, contact_name, email, phone, lead_time_days, notes from suppliers
     where business_id=$1 and deleted_at is null order by name`,
    [businessId],
  );
}
