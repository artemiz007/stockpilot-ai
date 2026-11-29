import "server-only";
import { sql, sqlOne, execute } from "@/lib/db";
import { formatMoney, round } from "@/lib/domain";
import {
  categoryDistribution,
  dashboardStats,
  lowStockProducts,
  monthlyActivity,
  reorderSuggestions,
  topWastage,
  type DateRange,
} from "@/lib/queries";
import { expiryOverview } from "@/lib/inventory";
import { notifyOwner } from "@/lib/notifications";

export type ReportType = "daily" | "weekly" | "monthly" | "custom";

export function reportRange(type: ReportType, now = new Date()): DateRange {
  const end = new Date(now);
  const start = new Date(now);
  if (type === "daily") start.setDate(start.getDate() - 1);
  else if (type === "weekly") start.setDate(start.getDate() - 7);
  else if (type === "monthly") start.setDate(start.getDate() - 30);
  else start.setDate(start.getDate() - 30);
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

export type ReportPayload = {
  generatedAt: string;
  range: DateRange;
  currency: string;
  businessName: string;
  stats: Awaited<ReturnType<typeof dashboardStats>>;
  categories: Awaited<ReturnType<typeof categoryDistribution>>;
  lowStock: Awaited<ReturnType<typeof lowStockProducts>>;
  expiry: Awaited<ReturnType<typeof expiryOverview>>;
  wastage: Awaited<ReturnType<typeof topWastage>>;
  reorders: Awaited<ReturnType<typeof reorderSuggestions>>;
  activity: Awaited<ReturnType<typeof monthlyActivity>>;
  movementBreakdown: { type: string; transactions: number; quantity: number }[];
};

export async function buildReport(businessId: string, type: ReportType, range?: DateRange): Promise<ReportPayload> {
  const business = await sqlOne<{ name: string; currency: string }>(`select name, currency from businesses where id=$1`, [businessId]);
  const window = range ?? reportRange(type);
  const [stats, categories, lowStock, expiry, wastage, reorders, activity, breakdown] = await Promise.all([
    dashboardStats(businessId),
    categoryDistribution(businessId),
    lowStockProducts(businessId),
    expiryOverview(businessId),
    topWastage(businessId, 10),
    reorderSuggestions(businessId),
    monthlyActivity(businessId, 6),
    sql<any>(
      `select type, count(*)::int as transactions, coalesce(sum(abs(quantity)),0)::text as quantity
       from stock_transactions where business_id=$1 and created_at >= $2::date and created_at < ($3::date + interval '1 day')
       group by type order by transactions desc`,
      [businessId, window.from, window.to],
    ),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    range: window,
    currency: business?.currency || "AED",
    businessName: business?.name || "Business",
    stats,
    categories,
    lowStock,
    expiry: { expired: expiry.expired, d3: expiry.d3, d7: expiry.d7, d30: expiry.d30, atRiskValue: expiry.atRiskValue },
    wastage,
    reorders,
    activity,
    movementBreakdown: breakdown.map((b) => ({ type: b.type, transactions: Number(b.transactions), quantity: Number(b.quantity) })),
  };
}

const TITLES: Record<ReportType, string> = {
  daily: "Daily inventory summary",
  weekly: "Weekly inventory overview",
  monthly: "Monthly inventory valuation",
  custom: "Inventory report",
};

export function reportToText(payload: ReportPayload, type: ReportType): { title: string; body: string } {
  const c = payload.currency;
  const money = (v: number) => formatMoney(v, c);
  const lines: string[] = [TITLES[type], `${payload.businessName} · ${payload.range.from} → ${payload.range.to}`, ""];

  if (type === "daily") {
    lines.push(
      `Inventory value: ${money(payload.stats.stockValue)} across ${payload.stats.products} products`,
      `Low stock: ${payload.stats.lowStock} product(s)`,
      `Expiring within 7 days: ${payload.stats.expiring7Qty} units`,
      `Expired stock: ${payload.stats.expiredQty} units (${money(payload.stats.expiredValue)})`,
      "",
      "Low stock products:",
      ...(payload.lowStock.slice(0, 10).map((p) => `• ${p.name}: ${p.currentQuantity} ${p.unit} (min ${p.minStock})`) || []),
    );
    if (payload.lowStock.length === 0) lines.push("• None — all products above their minimum levels.");
    lines.push("", "Movements recorded:", ...payload.movementBreakdown.map((m) => `• ${m.type}: ${m.quantity} units (${m.transactions} rows)`));
  } else if (type === "weekly") {
    lines.push(
      `Stock value: ${money(payload.stats.stockValue)}`,
      `Inbound (30d): ${payload.stats.inbound30} units · Outbound (30d): ${payload.stats.outbound30} units`,
      `Wastage (30d): ${money(payload.stats.wasteValue30)} (${payload.stats.wasteQty30} units)`,
      "",
      "Top wastage:",
      ...(payload.wastage.length ? payload.wastage.map((w) => `• ${w.name}: ${w.quantity} ${w.unit} — ${money(w.value)}`) : ["• No wastage recorded."]),
      "",
      "Reorder recommendations:",
      ...(payload.reorders.slice(0, 10).map(
        (r) => `• ${r.productName}: order ${r.suggestedQuantity} (${r.basis === "history" ? "usage-based" : "threshold-based"}${r.daysOfCover !== null ? `, ${r.daysOfCover} days cover` : ""})`,
      ) || []),
    );
    if (payload.reorders.length === 0) lines.push("• Nothing to reorder.");
  } else {
    lines.push(
      `Total inventory value: ${money(payload.stats.stockValue)}`,
      `Total quantity: ${payload.stats.totalQuantity} units`,
      `Products: ${payload.stats.products} · Transactions (30d): ${payload.stats.transactions30}`,
      `Expiry losses to date: ${money(payload.stats.expiredValue)}`,
      "",
      "Valuation by category:",
      ...payload.categories.map((cat) => `• ${cat.name}: ${money(cat.value)} (${cat.products} products)`),
      "",
      "Expiry risk:",
      `• Expired: ${payload.expiry.expired.length} batch(es)`,
      `• Within 3 days: ${payload.expiry.d3.length} batch(es)`,
      `• Within 7 days: ${payload.expiry.d7.length} batch(es)`,
      `• Within 30 days: ${payload.expiry.d30.length} batch(es)`,
      `• Value at risk: ${money(payload.expiry.atRiskValue)}`,
    );
  }

  lines.push("", "Open StockPilot AI for the full report and exports.");
  return { title: TITLES[type], body: lines.join("\n") };
}

export async function generateReport(businessId: string, type: ReportType, options?: { deliver?: boolean; createdBy?: string | null; range?: DateRange }) {
  const payload = await buildReport(businessId, type, options?.range);
  const text = reportToText(payload, type);
  const saved = await sqlOne<{ id: string }>(
    `insert into reports (business_id, type, period_start, period_end, payload, status, created_by)
     values ($1,$2,$3::date,$4::date,$5,$6,$7) returning id`,
    [
      businessId,
      type,
      payload.range.from,
      payload.range.to,
      JSON.stringify(payload),
      options?.deliver ? "sent" : "generated",
      options?.createdBy ?? null,
    ],
  );

  let delivery: string[] = [];
  if (options?.deliver) {
    delivery = await notifyOwner(businessId, { category: "report", title: `StockPilot AI — ${text.title}`, body: text.body });
    await execute(`update reports set status='sent' where id=$1`, [saved?.id]);
  }
  return { id: saved?.id, payload, text, delivery };
}

export async function recentReports(businessId: string, limit = 12) {
  return sql<any>(
    `select id, type, period_start, period_end, status, created_at from reports
     where business_id=$1 order by created_at desc limit $2`,
    [businessId, limit],
  );
}

export async function getReport(businessId: string, reportId: string) {
  return sqlOne<any>(`select * from reports where id=$1 and business_id=$2`, [reportId, businessId]);
}

export function reportCsv(payload: ReportPayload): string {
  const rows: string[][] = [];
  rows.push(["Section", "Item", "Value"]);
  rows.push(["Summary", "Inventory value", String(round(payload.stats.stockValue, 2))]);
  rows.push(["Summary", "Total quantity", String(payload.stats.totalQuantity)]);
  rows.push(["Summary", "Products", String(payload.stats.products)]);
  rows.push(["Summary", "Low stock products", String(payload.stats.lowStock)]);
  rows.push(["Summary", "Expired value", String(payload.stats.expiredValue)]);
  for (const cat of payload.categories) rows.push(["Category", cat.name, String(cat.value)]);
  for (const item of payload.lowStock) rows.push(["Low stock", `${item.name} (${item.sku})`, `${item.currentQuantity} / min ${item.minStock}`]);
  for (const item of payload.wastage) rows.push(["Wastage", item.name, `${item.quantity} ${item.unit} = ${item.value}`]);
  for (const item of payload.reorders) rows.push(["Reorder", item.productName, String(item.suggestedQuantity)]);
  return rows.map((r) => r.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(",")).join("\n");
}
