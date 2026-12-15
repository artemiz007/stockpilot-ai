import { sql, sqlOne } from "@/lib/db";

/**
 * Optional starter catalogue for new businesses. Records consistent batches and
 * matching "received" transactions so every balance is traceable from day one.
 */
export async function seedSampleInventory(businessId: string, userId: string): Promise<number> {
  const existing = await sqlOne<{ count: string }>(`select count(*)::text as count from products where business_id=$1`, [businessId]);
  if (Number(existing?.count ?? 0) > 0) return 0;

  const categories = ["Produce", "Dairy", "Meat & Poultry", "Dry Goods", "Beverages", "Cleaning"];
  const categoryIds = new Map<string, string>();
  for (const name of categories) {
    const row = await sqlOne<{ id: string }>(
      `insert into product_categories (business_id, name) values ($1,$2)
       on conflict (business_id, name) do update set name=excluded.name returning id`,
      [businessId, name],
    );
    if (row) categoryIds.set(name, row.id);
  }

  const supplier = await sqlOne<{ id: string }>(
    `insert into suppliers (business_id, name, contact_name, email, phone, lead_time_days)
     values ($1,'Global Fresh Distribution','Rashid Ali','orders@globalfresh.example','+15550000000',2) returning id`,
    [businessId],
  );

  const today = new Date();
  const iso = (offsetDays: number) => {
    const d = new Date(today.getTime() + offsetDays * 86_400_000);
    return d.toISOString().slice(0, 10);
  };
  const ago = (days: number, hours = 0) => {
    const d = new Date(today.getTime() - days * 86_400_000 - hours * 3_600_000);
    return d.toISOString();
  };

  type Sample = {
    name: string;
    sku: string;
    category: string;
    unit: string;
    cost: number;
    price: number;
    min: number;
    max: number;
    location: string;
    trackExpiry: boolean;
    batches: { qty: number; expiry?: number; batch?: string; cost?: number }[];
  };

  const samples: Sample[] = [
    { name: "Fresh Milk 1L", sku: "MILK-1L", category: "Dairy", unit: "carton", cost: 6.5, price: 9.5, min: 24, max: 120, location: "Chiller A", trackExpiry: true, batches: [{ qty: 36, expiry: 2, batch: "MK-2411" }, { qty: 24, expiry: 9, batch: "MK-2418" }] },
    { name: "Greek Yoghurt 500g", sku: "YOG-500", category: "Dairy", unit: "tub", cost: 5.25, price: 8, min: 15, max: 60, location: "Chiller A", trackExpiry: true, batches: [{ qty: 12, expiry: 3, batch: "YG-2407" }, { qty: 18, expiry: 18, batch: "YG-2415" }] },
    { name: "Chicken Breast (fresh)", sku: "CHK-BRST", category: "Meat & Poultry", unit: "kg", cost: 18, price: 28, min: 10, max: 40, location: "Chiller B", trackExpiry: true, batches: [{ qty: 6, expiry: 1, batch: "CB-1101" }] },
    { name: "Basmati Rice 5kg", sku: "RICE-5KG", category: "Dry Goods", unit: "bag", cost: 32, price: 46, min: 10, max: 50, location: "Dry store", trackExpiry: true, batches: [{ qty: 4, expiry: 210, batch: "RC-9001" }] },
    { name: "Olive Oil 1L", sku: "OIL-1L", category: "Dry Goods", unit: "bottle", cost: 21, price: 32, min: 12, max: 60, location: "Dry store", trackExpiry: true, batches: [{ qty: 22, expiry: 300, batch: "OL-3320" }] },
    { name: "Tomatoes (local)", sku: "TOM-KG", category: "Produce", unit: "kg", cost: 4.2, price: 7.5, min: 15, max: 60, location: "Produce rack", trackExpiry: true, batches: [{ qty: 9, expiry: 4, batch: "TM-5512" }] },
    { name: "Arabic Bread (pack)", sku: "BRD-PACK", category: "Dry Goods", unit: "pack", cost: 2.1, price: 4, min: 30, max: 150, location: "Bakery shelf", trackExpiry: true, batches: [{ qty: 44, expiry: 2, batch: "BR-7781" }] },
    { name: "Arabica Coffee Beans 1kg", sku: "COF-1KG", category: "Beverages", unit: "bag", cost: 46, price: 72, min: 6, max: 24, location: "Bar store", trackExpiry: true, batches: [{ qty: 5, expiry: 150, batch: "CF-2024" }] },
    { name: "Tomato Paste 800g", sku: "PST-800", category: "Dry Goods", unit: "can", cost: 7.8, price: 12, min: 12, max: 48, location: "Dry store", trackExpiry: true, batches: [{ qty: 30, expiry: -3, batch: "TP-6610" }] },
    { name: "Sparkling Water 500ml", sku: "WTR-500", category: "Beverages", unit: "bottle", cost: 1.3, price: 3, min: 48, max: 240, location: "Front chiller", trackExpiry: false, batches: [{ qty: 120 }] },
    { name: "Surface Cleaner 1L", sku: "CLN-1L", category: "Cleaning", unit: "bottle", cost: 9, price: 15, min: 4, max: 20, location: "Utility", trackExpiry: false, batches: [{ qty: 3 }] },
    { name: "UHT Cream 1L", sku: "CRM-1L", category: "Dairy", unit: "carton", cost: 8.4, price: 13, min: 8, max: 32, location: "Chiller A", trackExpiry: true, batches: [{ qty: 16, expiry: 26, batch: "CR-1201" }] },
  ];

  let count = 0;
  for (const sample of samples) {
    const product = await sqlOne<{ id: string }>(
      `insert into products (business_id, name, sku, category_id, unit, purchase_price, selling_price, current_quantity,
          min_stock, max_stock, supplier_id, storage_location, track_expiry)
       values ($1,$2,$3,$4,$5,$6,$7,0,$8,$9,$10,$11,$12) returning id`,
      [
        businessId,
        sample.name,
        sample.sku,
        categoryIds.get(sample.category) ?? null,
        sample.unit,
        sample.cost,
        sample.price,
        sample.min,
        sample.max,
        supplier?.id ?? null,
        sample.location,
        sample.trackExpiry,
      ],
    );
    if (!product) continue;

    let total = 0;
    for (const [index, batch] of sample.batches.entries()) {
      const batchRow = await sqlOne<{ id: string }>(
        `insert into inventory_batches (business_id, product_id, batch_number, quantity, unit_cost, expiry_date)
         values ($1,$2,$3,$4,$5,$6) returning id`,
        [
          businessId,
          product.id,
          batch.batch ?? `B-${sample.sku}-${index + 1}`,
          batch.qty,
          sample.cost,
          sample.trackExpiry && batch.expiry !== undefined ? iso(batch.expiry) : null,
        ],
      );
      total += batch.qty;
      await sql(
        `insert into stock_transactions (business_id, product_id, batch_id, type, quantity, unit_cost, reference, notes, user_id, created_at)
         values ($1,$2,$3,'received',$4,$5,$6,'Opening stock',$7,$8)`,
        [businessId, product.id, batchRow?.id ?? null, batch.qty, sample.cost, `GRN-${1000 + count}`, userId, ago(20 - index)],
      );
    }

    await sql(`update products set current_quantity=$2 where id=$1`, [product.id, total]);
    count++;
  }

  // a couple of realistic outbound movements so analytics has history
  const milk = await sqlOne<{ id: string; batch_id: string | null }>(
    `select p.id, (select b.id from inventory_batches b where b.product_id=p.id order by b.expiry_date asc limit 1) as batch_id
     from products p where p.business_id=$1 and p.sku='MILK-1L'`,
    [businessId],
  );
  if (milk) {
    for (let day = 1; day <= 6; day++) {
      await sql(
        `insert into stock_transactions (business_id, product_id, batch_id, type, quantity, unit_cost, reference, notes, user_id, created_at)
         values ($1,$2,$3,'sold',$4,$5,$6,'Daily sales', $7, $8)`,
        [businessId, milk.id, milk.batch_id, -3, 6.5, `POS-${2200 + day}`, userId, ago(day, 2)],
      );
    }
    await sql(`update inventory_batches set quantity = greatest(quantity - 18, 0) where id=$1`, [milk.batch_id]);
    await sql(
      `update products set current_quantity = (select coalesce(sum(quantity),0) from inventory_batches where product_id=$1) where id=$1`,
      [milk.id],
    );
  }

  const bread = await sqlOne<{ id: string; batch_id: string }>(
    `select p.id, (select b.id from inventory_batches b where b.product_id=p.id and b.quantity>0 order by b.expiry_date asc limit 1) as batch_id
     from products p where p.business_id=$1 and p.sku='BRD-PACK'`,
    [businessId],
  );
  if (bread?.batch_id) {
    await sql(
      `insert into stock_transactions (business_id, product_id, batch_id, type, quantity, unit_cost, reference, notes, user_id, created_at)
       values ($1,$2,$3,'damaged',-4,2.1,'WASTE-01','Damaged in delivery', $4, $5)`,
      [businessId, bread.id, bread.batch_id, userId, ago(2, 5)],
    );
    await sql(`update inventory_batches set quantity = quantity - 4 where id=$1`, [bread.batch_id]);
    await sql(
      `update products set current_quantity = (select coalesce(sum(quantity),0) from inventory_batches where product_id=$1) where id=$1`,
      [bread.id],
    );
  }

  return count;
}
