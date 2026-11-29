import { NextResponse } from "next/server";
import { toCsv } from "@/lib/domain";

export async function GET() {
  const csv = toCsv(
    ["name", "sku", "barcode", "category", "unit", "purchase_price", "selling_price", "quantity", "min_stock", "max_stock", "supplier", "location", "track_expiry", "expiry_date", "batch_number"],
    [
      ["Fresh Milk 1L", "MILK-1L", "6291041500012", "Dairy", "carton", 6.5, 9.5, 48, 24, 120, "Gulf Fresh Distribution", "Chiller A", "true", "2026-12-20", "MK-2411"],
      ["Basmati Rice 5kg", "RICE-5KG", "", "Dry Goods", "bag", 32, 46, 20, 10, 50, "Gulf Fresh Distribution", "Dry store", "true", "2027-06-30", "RC-9001"],
      ["Sparkling Water 500ml", "WTR-500", "", "Beverages", "bottle", 1.3, 3, 120, 48, 240, "", "Front chiller", "false", "", ""],
    ],
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="stockpilot-import-template.csv"',
    },
  });
}
