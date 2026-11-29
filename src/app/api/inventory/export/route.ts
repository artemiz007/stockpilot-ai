import { NextResponse } from "next/server";
import { getBusinessContext } from "@/lib/auth";
import { sql } from "@/lib/db";
import { toCsv } from "@/lib/domain";
import { audit } from "@/lib/audit";

export async function GET(request: Request) {
  const ctx = await getBusinessContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const dataset = new URL(request.url).searchParams.get("dataset") || "products";

  if (dataset === "transactions") {
    const rows = await sql<any>(
      `select t.created_at, p.name as product, p.sku, t.type, t.quantity, p.unit, t.unit_cost, t.reference, t.notes,
              u.full_name as user_name, b.batch_number
       from stock_transactions t join products p on p.id=t.product_id
       left join inventory_batches b on b.id=t.batch_id left join users u on u.id=t.user_id
       where t.business_id=$1 order by t.created_at desc limit 20000`,
      [ctx.business.id],
    );
    const csv = toCsv(
      ["created_at", "product", "sku", "type", "quantity", "unit", "unit_cost", "reference", "notes", "user", "batch"],
      rows.map((r) => [r.created_at, r.product, r.sku, r.type, r.quantity, r.unit, r.unit_cost, r.reference, r.notes, r.user_name, r.batch_number]),
    );
    await audit({ businessId: ctx.business.id, actorId: ctx.user.id, action: "export.transactions" });
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="stock-transactions-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const rows = await sql<any>(
    `select p.name, p.sku, p.barcode, coalesce(c.name,'') as category, p.unit, p.purchase_price, p.selling_price,
            p.current_quantity, p.min_stock, p.max_stock, coalesce(s.name,'') as supplier, p.storage_location,
            p.track_expiry, (select min(b.expiry_date) from inventory_batches b where b.product_id=p.id and b.quantity>0) as nearest_expiry
     from products p left join product_categories c on c.id=p.category_id left join suppliers s on s.id=p.supplier_id
     where p.business_id=$1 and p.deleted_at is null order by p.name`,
    [ctx.business.id],
  );
  const csv = toCsv(
    ["name", "sku", "barcode", "category", "unit", "purchase_price", "selling_price", "quantity", "min_stock", "max_stock", "supplier", "location", "track_expiry", "nearest_expiry"],
    rows.map((r) => [
      r.name, r.sku, r.barcode, r.category, r.unit, r.purchase_price, r.selling_price, r.current_quantity,
      r.min_stock, r.max_stock, r.supplier, r.storage_location, r.track_expiry,
      r.nearest_expiry ? String(r.nearest_expiry).slice(0, 10) : "",
    ]),
  );
  await audit({ businessId: ctx.business.id, actorId: ctx.user.id, action: "export.products" });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="stockpilot-products-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
