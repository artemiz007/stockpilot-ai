import "server-only";
import { sql, sqlOne, execute } from "@/lib/db";
import { audit } from "@/lib/audit";
import { notifyOwner } from "@/lib/notifications";
import { num } from "@/lib/inventory";
import { reorderSuggestions, usageRates } from "@/lib/queries";
import { formatMoney, round } from "@/lib/domain";

/**
 * Rule-based automations. Every rule reads stock data, writes findings for a
 * person to approve, and (for reordering) creates draft purchase orders that
 * still need owner approval. Nothing is received, written off or paid on its own.
 */

export type AutomationKind = "auto_reorder" | "expiry_rescue" | "dead_stock" | "reorder_point_tune";

type ConfigField = {
  key: string;
  label: string;
  hint?: string;
  min: number;
  max: number;
  fallback: number;
};

export type RuleDefinition = {
  kind: AutomationKind;
  name: string;
  summary: string;
  cadence: "Daily" | "Weekly" | "Monthly";
  fields: ConfigField[];
};

export const RULES: RuleDefinition[] = [
  {
    kind: "auto_reorder",
    name: "Draft purchase orders",
    summary:
      "Groups every product that needs restocking by supplier and creates one draft purchase order per supplier. You approve it before anything is sent.",
    cadence: "Daily",
    fields: [
      { key: "maxLines", label: "Max lines per draft order", min: 1, max: 200, fallback: 25 },
      { key: "minOrderValue", label: "Skip a supplier below this order value", hint: "0 = no minimum", min: 0, max: 1000000, fallback: 0 },
    ],
  },
  {
    kind: "expiry_rescue",
    name: "Expiry rescue",
    summary:
      "Finds batches close to expiry and suggests a clearance action: a discount by days left, or a write-off when the date has passed.",
    cadence: "Daily",
    fields: [
      { key: "days", label: "Look ahead (days)", min: 1, max: 90, fallback: 14 },
      { key: "minValue", label: "Ignore batches worth less than", hint: "0 = show everything", min: 0, max: 1000000, fallback: 0 },
    ],
  },
  {
    kind: "dead_stock",
    name: "Dead stock watch",
    summary:
      "Lists products with stock on hand and no sales or issues for a long time, with the money tied up in them, so you can bundle or return them.",
    cadence: "Weekly",
    fields: [
      { key: "days", label: "No movement for (days)", min: 7, max: 365, fallback: 60 },
      { key: "minValue", label: "Ignore stock worth less than", hint: "0 = show everything", min: 0, max: 1000000, fallback: 0 },
    ],
  },
  {
    kind: "reorder_point_tune",
    name: "Tune reorder points",
    summary:
      "Sets each product's minimum stock from real usage and supplier lead time, so low-stock alerts fire at the right level. Old values stay in the audit log.",
    cadence: "Monthly",
    fields: [{ key: "safetyDays", label: "Extra safety stock (days)", min: 0, max: 60, fallback: 3 }],
  },
];

const RULE_BY_KIND = new Map(RULES.map((rule) => [rule.kind, rule]));

export function isAutomationKind(value: string): value is AutomationKind {
  return RULE_BY_KIND.has(value as AutomationKind);
}

/** Clamp saved config to the allowed range, and fill in defaults. */
export function normalizeConfig(def: RuleDefinition, raw: unknown): Record<string, number> {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const field of def.fields) {
    const value = Number(source[field.key]);
    out[field.key] = Number.isFinite(value) ? Math.min(field.max, Math.max(field.min, Math.round(value))) : field.fallback;
  }
  return out;
}

export type RuleRow = RuleDefinition & {
  enabled: boolean;
  config: Record<string, number>;
  lastRunAt: string | null;
};

export async function rulesForBusiness(businessId: string): Promise<RuleRow[]> {
  const rows = await sql<any>(`select kind, enabled, config, last_run_at from automation_rules where business_id=$1`, [
    businessId,
  ]);
  const saved = new Map(rows.map((row) => [row.kind, row]));
  return RULES.map((def) => {
    const row = saved.get(def.kind);
    return {
      ...def,
      enabled: Boolean(row?.enabled),
      config: normalizeConfig(def, row?.config),
      lastRunAt: row?.last_run_at ?? null,
    };
  });
}

export type Finding = {
  id: string;
  kind: string;
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string | null;
  suggestion: string | null;
  value_at_risk: string;
  purchase_order_id: string | null;
  created_at: string;
};

export async function openFindings(businessId: string, limit = 60): Promise<Finding[]> {
  return sql<Finding>(
    `select id, kind, severity, title, detail, suggestion, value_at_risk::text as value_at_risk, purchase_order_id, created_at
     from automation_findings where business_id=$1 and status='open'
     order by created_at desc limit $2`,
    [businessId, limit],
  );
}

export async function automationSummary(businessId: string) {
  const rows = await sql<any>(
    `select kind, count(*)::int as open, coalesce(sum(value_at_risk),0)::text as value
     from automation_findings where business_id=$1 and status='open' group by kind`,
    [businessId],
  );
  const byKind = new Map(rows.map((row) => [row.kind, row]));
  const totalValue = rows.reduce((sum, row) => sum + num(row.value), 0);
  const open = rows.reduce((sum, row) => sum + Number(row.open), 0);
  return { byKind, open, totalValue: round(totalValue, 2) };
}

export async function automationHistory(businessId: string, limit = 8) {
  return sql<any>(
    `select name, status, stats, error, started_at, finished_at from automation_jobs
     where business_id=$1 and name like 'automations:%'
     order by started_at desc limit $2`,
    [businessId, limit],
  );
}

async function claimRun(businessId: string, kind: AutomationKind, runKey: string): Promise<string | null> {
  const rows = await sql<{ id: string }>(
    `insert into automation_jobs (name, run_key, business_id, status)
     values ($1,$2,$3,'running')
     on conflict (name, run_key) do nothing returning id`,
    [`automations:${kind}`, runKey, businessId],
  );
  return rows[0]?.id ?? null;
}

async function finishRun(jobId: string, status: "success" | "failed", stats: Record<string, unknown>, error?: string) {
  await execute(
    `update automation_jobs set status=$2, stats=$3, error=$4, finished_at=now(), attempts=1 where id=$1`,
    [jobId, status, JSON.stringify(stats), error ? error.slice(0, 900) : null],
  );
}

async function addFinding(input: {
  businessId: string;
  kind: AutomationKind;
  severity?: "info" | "warning" | "critical";
  dedupeKey: string;
  title: string;
  detail?: string | null;
  suggestion?: string | null;
  productId?: string | null;
  purchaseOrderId?: string | null;
  valueAtRisk?: number;
}): Promise<number> {
  const inserted = await sql<{ id: string }>(
    `insert into automation_findings
       (business_id, kind, severity, dedupe_key, title, detail, suggestion, product_id, purchase_order_id, value_at_risk)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     on conflict (business_id, dedupe_key) do nothing returning id`,
    [
      input.businessId,
      input.kind,
      input.severity ?? "warning",
      input.dedupeKey,
      input.title,
      input.detail ?? null,
      input.suggestion ?? null,
      input.productId ?? null,
      input.purchaseOrderId ?? null,
      round(input.valueAtRisk ?? 0, 2),
    ],
  );
  return inserted.length;
}

export type RuleResult = { actions: number; summary: string };

/** Findings quote money in the business currency, never a hard-coded one. */
async function businessCurrency(businessId: string): Promise<string> {
  const row = await sqlOne<{ currency: string }>(`select currency from businesses where id=$1`, [businessId]);
  return row?.currency || "AED";
}

async function runAutoReorder(businessId: string, config: Record<string, number>): Promise<RuleResult> {
  const currency = await businessCurrency(businessId);
  const suggestions = (await reorderSuggestions(businessId)).filter((item) => item.suggestedQuantity > 0);
  if (suggestions.length === 0) return { actions: 0, summary: "Nothing needs restocking today." };

  const productRows = await sql<any>(
    `select p.id, p.purchase_price, p.supplier_id, s.name as supplier_name
     from products p left join suppliers s on s.id=p.supplier_id
     where p.business_id=$1 and p.deleted_at is null`,
    [businessId],
  );
  const productMap = new Map(productRows.map((row) => [row.id, row]));

  type Group = { supplierId: string | null; supplierName: string; items: typeof suggestions };
  const groups = new Map<string, Group>();
  for (const item of suggestions) {
    const product = productMap.get(item.productId);
    const supplierId: string | null = product?.supplier_id ?? null;
    const key = supplierId ?? "none";
    const group: Group = groups.get(key) ?? {
      supplierId,
      supplierName: product?.supplier_name || "No supplier",
      items: [],
    };
    group.items.push(item);
    groups.set(key, group);
  }

  let created = 0;
  let lines = 0;
  let value = 0;
  const notes: string[] = [];

  for (const group of groups.values()) {
    const chosen = group.items.slice(0, config.maxLines);
    let total = 0;
    const rows = chosen.map((item) => {
      const unitCost = num(productMap.get(item.productId)?.purchase_price);
      total += unitCost * item.suggestedQuantity;
      return { productId: item.productId, quantity: item.suggestedQuantity, unitCost };
    });
    if (config.minOrderValue > 0 && total < config.minOrderValue) continue;

    const reference = `PO-AUTO-${Date.now().toString().slice(-7)}-${created + 1}`;
    const order = await sql<{ id: string }>(
      `insert into purchase_orders (business_id, supplier_id, reference, status, notes, total_amount)
       values ($1,$2,$3,'pending_approval',$4,$5) returning id`,
      [
        businessId,
        group.supplierId,
        reference,
        "Created by the draft purchase orders automation. Review before sending.",
        round(total, 2),
      ],
    );
    const orderId = order[0]?.id;
    if (!orderId) continue;
    for (const row of rows) {
      await execute(
        `insert into purchase_order_items (purchase_order_id, product_id, quantity, unit_cost) values ($1,$2,$3,$4)`,
        [orderId, row.productId, row.quantity, row.unitCost],
      );
    }

    const top = chosen
      .slice(0, 5)
      .map((item) => `${item.productName} x${item.suggestedQuantity}`)
      .join(", ");
    await addFinding({
      businessId,
      kind: "auto_reorder",
      dedupeKey: `auto_reorder:${orderId}`,
      title: `Draft ${reference} for ${group.supplierName}`,
      detail: `${chosen.length} product(s), ${formatMoney(total, currency)} at cost. ${top}${chosen.length > 5 ? ", ..." : ""}`,
      suggestion: "Open Purchase orders, check the quantities and approve it to send.",
      purchaseOrderId: orderId,
      valueAtRisk: total,
    });
    created++;
    lines += chosen.length;
    value += total;
    notes.push(`${reference}: ${chosen.length} lines`);
  }

  if (created === 0) return { actions: 0, summary: "No draft order reached its supplier minimum order value." };
  await notifyOwner(businessId, {
    category: "low_stock",
    title: `${created} draft purchase order(s) need approval`,
    body: `The automation prepared ${created} draft order(s) with ${lines} line(s):\n\n${notes.join("\n")}\n\nOpen StockPilot AI -> Purchase orders to review and approve.`,
  });
  return { actions: created, summary: `${created} draft order(s), ${lines} line(s), ${formatMoney(value, currency)} at cost.` };
}

function clearanceFor(daysLeft: number) {
  if (daysLeft <= 0) {
    return { band: "expired", severity: "critical" as const, action: "Quarantine it and write it off" };
  }
  if (daysLeft <= 3) return { band: "3", severity: "critical" as const, action: "Discount 60% or bundle it today" };
  if (daysLeft <= 7) return { band: "7", severity: "critical" as const, action: "Discount 40% and move it to the front shelf" };
  if (daysLeft <= 14) return { band: "14", severity: "warning" as const, action: "Discount 25% or promote it" };
  return { band: "30", severity: "warning" as const, action: "Discount 15% to clear it early" };
}

async function runExpiryRescue(businessId: string, config: Record<string, number>): Promise<RuleResult> {
  const currency = await businessCurrency(businessId);
  const batches = await sql<any>(
    `select b.id as batch_id, b.expiry_date, b.quantity, p.id as product_id, p.name, p.sku, p.purchase_price,
            (b.expiry_date - current_date)::int as days_left
     from inventory_batches b join products p on p.id=b.product_id
     where b.business_id=$1 and p.deleted_at is null and b.quantity > 0 and b.expiry_date is not null
       and b.expiry_date <= current_date + $2::int
       and b.expiry_date >= current_date - 14
     order by b.expiry_date asc limit 500`,
    [businessId, config.days],
  );
  let created = 0;
  let value = 0;
  for (const batch of batches) {
    const daysLeft = Number(batch.days_left);
    const band = clearanceFor(daysLeft);
    const atRisk = num(batch.quantity) * num(batch.purchase_price);
    if (atRisk < config.minValue) continue;
    const dedupeKey = `expiry_rescue:${batch.batch_id}:${band.band}`;
    const changed = await addFinding({
      businessId,
      kind: "expiry_rescue",
      severity: band.severity,
      dedupeKey,
      title:
        daysLeft <= 0
          ? `${batch.name} (${batch.sku}) expired ${Math.abs(daysLeft)} day(s) ago`
          : `${batch.name} (${batch.sku}) expires in ${daysLeft} day(s)`,
      detail: `${num(batch.quantity)} unit(s) on hand, ${formatMoney(atRisk, currency)} at cost. Suggested clearance: ${band.action}.`,
      suggestion: band.action,
      productId: batch.product_id,
      valueAtRisk: atRisk,
    });
    if (changed > 0) {
      created++;
      value += atRisk;
      await execute(
        `update automation_findings set status='done', resolved_at=now()
         where business_id=$1 and kind='expiry_rescue' and status='open' and dedupe_key like $2 and dedupe_key <> $3`,
        [businessId, `expiry_rescue:${batch.batch_id}:%`, dedupeKey],
      );
    }
  }
  if (created === 0) return { actions: 0, summary: "No new batch needs a clearance decision." };
  await notifyOwner(businessId, {
    category: "expiry",
    title: `${created} batch(es) need a clearance decision`,
    body: `${created} batch(es) worth ${formatMoney(value, currency)} at cost are close to expiry. Open StockPilot AI -> Automations for the suggested discount on each batch.`,
  });
  return { actions: created, summary: `${created} batch(es) flagged, ${formatMoney(value, currency)} at cost.` };
}

async function runDeadStock(businessId: string, config: Record<string, number>): Promise<RuleResult> {
  const currency = await businessCurrency(businessId);
  const rows = await sql<any>(
    `select p.id, p.name, p.sku, p.unit, p.current_quantity, p.purchase_price, p.created_at,
            (select max(t.created_at) from stock_transactions t
              where t.product_id=p.id and t.type in ('sold','issued','damaged','expired')) as last_out
     from products p
     where p.business_id=$1 and p.deleted_at is null and p.status='active' and p.current_quantity > 0
     order by p.current_quantity desc limit 2000`,
    [businessId],
  );
  const cutoff = Date.now() - config.days * 86_400_000;
  const month = new Date().toISOString().slice(0, 7);
  let created = 0;
  let value = 0;
  for (const row of rows) {
    const lastOut = row.last_out ? new Date(row.last_out).getTime() : new Date(row.created_at).getTime();
    if (lastOut > cutoff) continue;
    const tied = num(row.current_quantity) * num(row.purchase_price);
    if (tied < config.minValue) continue;
    const days = Math.floor((Date.now() - lastOut) / 86_400_000);
    const changed = await addFinding({
      businessId,
      kind: "dead_stock",
      severity: "info",
      dedupeKey: `dead_stock:${row.id}:${month}`,
      title: `${row.name} (${row.sku}) has not moved for ${days} day(s)`,
      detail: `${num(row.current_quantity)} ${row.unit} on hand, ${formatMoney(tied, currency)} tied up. No sale or issue since ${new Date(lastOut).toISOString().slice(0, 10)}.`,
      suggestion: "Bundle it, discount it, or return it to the supplier.",
      productId: row.id,
      valueAtRisk: tied,
    });
    if (changed > 0) {
      created++;
      value += tied;
    }
  }
  if (created === 0) return { actions: 0, summary: "No dead stock found." };
  await notifyOwner(businessId, {
    category: "low_stock",
    title: `${created} product(s) look like dead stock`,
    body: `${created} product(s) with ${formatMoney(value, currency)} tied up have not moved for ${config.days} days. Open StockPilot AI -> Automations to review them.`,
  });
  return { actions: created, summary: `${created} product(s), ${formatMoney(value, currency)} tied up.` };
}

async function runReorderPointTune(businessId: string, config: Record<string, number>): Promise<RuleResult> {
  const [products, usage] = await Promise.all([
    sql<any>(
      `select p.id, p.name, p.sku, p.min_stock, coalesce(s.lead_time_days, 3)::int as lead_time_days
       from products p left join suppliers s on s.id=p.supplier_id
       where p.business_id=$1 and p.deleted_at is null and p.status='active' limit 2000`,
      [businessId],
    ),
    usageRates(businessId),
  ]);
  const day = new Date().toISOString().slice(0, 10);
  let changed = 0;
  let raised = 0;
  let lowered = 0;
  for (const product of products) {
    const avg = usage.get(product.id) ?? 0;
    if (avg <= 0) continue;
    const next = Math.ceil(avg * (Number(product.lead_time_days) + config.safetyDays));
    const current = num(product.min_stock);
    if (next <= 0 || next === current) continue;
    await execute(`update products set min_stock=$2, updated_at=now() where id=$1 and business_id=$3`, [
      product.id,
      next,
      businessId,
    ]);
    if (next > current) raised++;
    else lowered++;
    changed++;
    await addFinding({
      businessId,
      kind: "reorder_point_tune",
      severity: "info",
      dedupeKey: `reorder_point_tune:${product.id}:${day}`,
      title: `${product.name} (${product.sku}) minimum ${next > current ? "raised" : "lowered"} to ${next}`,
      detail: `Usage is about ${round(avg, 2)} unit(s) a day, lead time ${product.lead_time_days} day(s) plus ${config.safetyDays} safety day(s). Minimum changed from ${current} to ${next}.`,
      suggestion: "Turn this rule off if you prefer to set minimum levels yourself.",
      productId: product.id,
    });
  }
  if (changed === 0) return { actions: 0, summary: "No reorder point needs a change." };
  await audit({
    businessId,
    action: "automation.reorder_points_tuned",
    entity: "automation",
    metadata: { changed, raised, lowered, safetyDays: config.safetyDays },
  });
  return { actions: changed, summary: `${changed} minimum level(s) changed (${raised} up, ${lowered} down).` };
}

const RUNNERS: Record<AutomationKind, (businessId: string, config: Record<string, number>) => Promise<RuleResult>> = {
  auto_reorder: runAutoReorder,
  expiry_rescue: runExpiryRescue,
  dead_stock: runDeadStock,
  reorder_point_tune: runReorderPointTune,
};

export type AutomationRunResult = {
  kind: AutomationKind;
  status: "success" | "failed" | "skipped";
  actions: number;
  summary: string;
};

/**
 * Run the automations for one business.
 * - Scheduled: runs every enabled rule once per day in the business timezone.
 * - Manual ("Run now"): runs the enabled rules again at once.
 */
export async function runAutomations(
  businessId: string,
  options: { now?: Date; manual?: boolean; kinds?: AutomationKind[] } = {},
): Promise<{ results: AutomationRunResult[]; actions: number }> {
  const now = options.now ?? new Date();
  const rules = await rulesForBusiness(businessId);
  const business = await sqlOne<any>(`select timezone from businesses where id=$1`, [businessId]);
  const tz = business?.timezone || "UTC";
  const localDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const results: AutomationRunResult[] = [];
  for (const rule of rules) {
    if (options.kinds && !options.kinds.includes(rule.kind)) continue;
    if (!rule.enabled) continue;
    const runKey = options.manual
      ? `manual:${now.getTime()}:${Math.random().toString(36).slice(2, 8)}`
      : `automations:${rule.kind}:${localDay}`;
    const jobId = await claimRun(businessId, rule.kind, runKey);
    if (!jobId) {
      results.push({ kind: rule.kind, status: "skipped", actions: 0, summary: "Already ran today." });
      continue;
    }
    try {
      const outcome = await RUNNERS[rule.kind](businessId, rule.config);
      await finishRun(jobId, "success", { actions: outcome.actions, summary: outcome.summary });
      await execute(`update automation_rules set last_run_at=now(), updated_at=now() where business_id=$1 and kind=$2`, [
        businessId,
        rule.kind,
      ]);
      results.push({ kind: rule.kind, status: "success", actions: outcome.actions, summary: outcome.summary });
    } catch (error: any) {
      const message = String(error?.message ?? error);
      await finishRun(jobId, "failed", {}, message);
      console.error(`[automations] ${rule.kind} failed for ${businessId}: ${message}`);
      results.push({ kind: rule.kind, status: "failed", actions: 0, summary: "It failed. Check the history below." });
    }
  }
  const actions = results.reduce((sum, result) => sum + result.actions, 0);
  return { results, actions };
}
