/**
 * Pure business rules — no database, no framework imports.
 * Everything here is unit tested in tests/domain.test.ts.
 */

export type MovementType =
  | "received"
  | "issued"
  | "sold"
  | "damaged"
  | "expired"
  | "adjustment"
  | "return";

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  received: "Stock received",
  issued: "Stock issued",
  sold: "Stock sold",
  damaged: "Damaged goods",
  expired: "Expired goods",
  adjustment: "Manual adjustment",
  return: "Customer return",
};

const INBOUND: MovementType[] = ["received", "return"];

/** Direction of a movement: + adds to stock, - removes stock. */
export function movementDirection(type: MovementType): 1 | -1 {
  if (INBOUND.includes(type)) return 1;
  if (type === "adjustment") return 1; // signed quantity, handled by caller
  return -1;
}

/** Quantity delta applied to stock for a transaction row. Negative quantity on adjustments = outbound. */
export function movementDelta(type: MovementType, quantity: number): number {
  if (type === "adjustment") return quantity;
  return movementDirection(type) * Math.abs(quantity);
}

export function isInbound(type: MovementType): boolean {
  return type === "received" || type === "return";
}

export function isLowStock(currentQuantity: number, minStock: number): boolean {
  return minStock > 0 && currentQuantity <= minStock;
}

export type BatchLike = {
  id: string;
  quantity: number;
  expiry_date?: string | Date | null;
  created_at?: string | Date | null;
  batch_number?: string | null;
};

function toTime(value?: string | Date | null): number {
  if (!value) return Number.MAX_SAFE_INTEGER;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
}

/** FIFO by expiry date (soonest first), then by creation order. Batches without expiry go last. */
export function sortBatchesFifo<T extends BatchLike>(batches: T[]): T[] {
  return [...batches].sort((a, b) => {
    const ea = toTime(a.expiry_date);
    const eb = toTime(b.expiry_date);
    if (ea !== eb) return ea - eb;
    return toTime(a.created_at) - toTime(b.created_at);
  });
}

/** Allocate a requested outbound quantity across batches. Returns allocations; shortfall > 0 means insufficient stock. */
export function allocateAcrossBatches<T extends BatchLike>(
  batches: T[],
  requested: number,
): { allocations: { batch: T; quantity: number }[]; shortfall: number } {
  let remaining = Math.abs(requested);
  const allocations: { batch: T; quantity: number }[] = [];
  for (const batch of sortBatchesFifo(batches)) {
    if (remaining <= 0) break;
    if (batch.quantity <= 0) continue;
    const take = Math.min(batch.quantity, remaining);
    allocations.push({ batch, quantity: take });
    remaining -= take;
  }
  return { allocations, shortfall: Math.max(0, round(remaining, 3)) };
}

export function round(value: number, digits = 2): number {
  const f = Math.pow(10, digits);
  return Math.round(value * f) / f;
}

/* ------------------------------------------------------------------ expiry */

export type ExpiryEvaluation =
  | { kind: "none" }
  | { kind: "expired"; daysRemaining: number }
  | { kind: "expiring"; daysRemaining: number; thresholdDays: number };

/**
 * Decide which expiry alert (if any) applies for a batch.
 * `days` is the business's notification ladder, e.g. [30, 14, 7, 3, 0].
 * The smallest configured threshold that has been reached wins, which prevents
 * duplicate alerts on consecutive days.
 */
export function evaluateExpiry(
  expiryDate: string | Date | null | undefined,
  days: number[],
  today: Date = new Date(),
): ExpiryEvaluation {
  if (!expiryDate) return { kind: "none" };
  const expiry = new Date(`${toDateOnly(expiryDate)}T00:00:00Z`);
  if (Number.isNaN(expiry.getTime())) return { kind: "none" };
  const todayUtc = new Date(`${toDateOnly(today)}T00:00:00Z`);
  const daysRemaining = Math.round((expiry.getTime() - todayUtc.getTime()) / 86_400_000);

  if (daysRemaining < 0) return { kind: "expired", daysRemaining };

  const ladder = [...new Set(days.filter((d) => Number.isFinite(d) && d >= 0))].sort((a, b) => a - b);
  const reached = ladder.filter((d) => daysRemaining <= d);
  if (reached.length === 0) return { kind: "none" };
  return { kind: "expiring", daysRemaining, thresholdDays: reached[0] };
}

export function toDateOnly(value: string | Date): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

/* ----------------------------------------------------------------- reorder */

export type ReorderInput = {
  productId: string;
  productName: string;
  currentQuantity: number;
  minStock: number;
  maxStock?: number | null;
  /** Average daily outbound usage from recorded stock transactions. 0 = no history. */
  avgDailyUsage: number;
  leadTimeDays: number;
  pendingOnOrder: number;
  unitCost?: number;
};

export type ReorderSuggestion = {
  productId: string;
  productName: string;
  currentQuantity: number;
  minStock: number;
  targetStock: number;
  suggestedQuantity: number;
  daysOfCover: number | null;
  leadTimeDays: number;
  /** "history" when consumption data exists, "threshold" when we only know the minimum level. */
  basis: "history" | "threshold";
  estimatedCost: number;
  reason: string;
};

export function suggestReorder(input: ReorderInput): ReorderSuggestion {
  const usage = Math.max(0, input.avgDailyUsage);
  const leadTime = Math.max(0, input.leadTimeDays);
  const pipeline = Math.max(0, input.pendingOnOrder);
  const maxStock = input.maxStock && input.maxStock > 0 ? input.maxStock : 0;

  const leadTimeDemand = usage * leadTime;
  const targetStock = maxStock > 0 ? maxStock : Math.max(input.minStock * 2, input.minStock + leadTimeDemand);

  const raw = targetStock - input.currentQuantity - pipeline;
  const suggestedQuantity = raw > 0 ? Math.ceil(raw) : 0;

  const basis: "history" | "threshold" = usage > 0 ? "history" : "threshold";
  const daysOfCover = usage > 0 ? round(input.currentQuantity / usage, 1) : null;

  const reason =
    basis === "history"
      ? `${round(usage, 2)} ${"units"}/day average usage over the last 30 days; ${leadTime}-day supplier lead time.`
      : `Stock is at or below the minimum level of ${input.minStock}; no sales history recorded yet.`;

  return {
    productId: input.productId,
    productName: input.productName,
    currentQuantity: input.currentQuantity,
    minStock: input.minStock,
    targetStock: round(targetStock, 3),
    suggestedQuantity,
    daysOfCover,
    leadTimeDays: leadTime,
    basis,
    estimatedCost: round(suggestedQuantity * (input.unitCost ?? 0), 2),
    reason,
  };
}

/* -------------------------------------------------------------- automation */

/** Stable once-per-day key in the business timezone, preventing duplicate scheduled runs. */
export function dailyRunKey(job: string, date: Date, timezone: string): string {
  const local = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return `${job}:${local}`;
}

/** ISO week key (e.g. 2026-W48) in the business timezone. */
export function weeklyRunKey(job: string, date: Date, timezone: string): string {
  const local = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const d = new Date(`${local}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${job}:${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function monthlyRunKey(job: string, date: Date, timezone: string): string {
  const local = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
  }).format(date);
  return `${job}:${local}`;
}

export function localDateParts(date: Date, timezone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/* --------------------------------------------------------------- billing */

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "paused";

/** Team chat is a Professional and Enterprise feature. */
export const TEAM_CHAT_PLANS = ["professional", "enterprise"];

export function teamChatEnabled(planCode: string | null | undefined): boolean {
  return TEAM_CHAT_PLANS.includes(String(planCode || "").toLowerCase());
}

export type Entitlements = {
  access: "full" | "read_only" | "none";
  planCode: string;
  planName: string;
  productLimit: number;
  staffLimit: number;
  aiEnabled: boolean;
  whatsappEnabled: boolean;
  advancedAnalytics: boolean;
  teamChat: boolean;
  trialDaysLeft: number | null;
  status: SubscriptionStatus | "none";
};

/** Derive entitlements from plan + subscription rows. Never trust the client for this. */
export function computeEntitlements(
  plan: { code: string; name: string; product_limit: number; staff_limit: number; ai_enabled: boolean; whatsapp_enabled: boolean; advanced_analytics: boolean; trial_days: number } | null,
  subscription:
    | { status: SubscriptionStatus; trial_ends_at?: string | Date | null; current_period_end?: string | Date | null }
    | null,
  now: Date = new Date(),
): Entitlements {
  if (!plan) {
    return {
      access: "none",
      planCode: "none",
      planName: "No plan",
      productLimit: 0,
      staffLimit: 0,
      aiEnabled: false,
      whatsappEnabled: false,
      advancedAnalytics: false,
      teamChat: false,
      trialDaysLeft: null,
      status: "none",
    };
  }

  const base = {
    planCode: plan.code,
    planName: plan.name,
    productLimit: plan.product_limit,
    staffLimit: plan.staff_limit,
    aiEnabled: plan.ai_enabled,
    whatsappEnabled: plan.whatsapp_enabled,
    advancedAnalytics: plan.advanced_analytics,
    teamChat: teamChatEnabled(plan.code),
  };

  if (!subscription) {
    return { ...base, access: "read_only", trialDaysLeft: null, status: "none", aiEnabled: false, whatsappEnabled: false };
  }

  const trialEnd = subscription.trial_ends_at ? new Date(subscription.trial_ends_at) : null;
  const periodEnd = subscription.current_period_end ? new Date(subscription.current_period_end) : null;

  if (subscription.status === "trialing") {
    if (trialEnd && trialEnd.getTime() > now.getTime()) {
      const days = Math.ceil((trialEnd.getTime() - now.getTime()) / 86_400_000);
      return { ...base, access: "full", trialDaysLeft: days, status: "trialing" };
    }
    return { ...base, access: "read_only", trialDaysLeft: 0, status: "past_due", aiEnabled: false, whatsappEnabled: false };
  }

  if (subscription.status === "active") {
    if (periodEnd && periodEnd.getTime() < now.getTime() - 3 * 86_400_000) {
      return { ...base, access: "read_only", trialDaysLeft: null, status: "past_due" };
    }
    return { ...base, access: "full", trialDaysLeft: null, status: "active" };
  }

  if (subscription.status === "past_due") {
    return { ...base, access: "read_only", trialDaysLeft: null, status: "past_due", aiEnabled: false, whatsappEnabled: false };
  }

  return { ...base, access: "read_only", trialDaysLeft: null, status: subscription.status, aiEnabled: false, whatsappEnabled: false };
}

export function nextPeriodEnd(from: Date, interval: "month" | "year"): Date {
  const d = new Date(from);
  if (interval === "year") d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

export function annualSavingPercent(monthly: number, annual: number): number {
  if (!monthly || !annual) return 0;
  const full = monthly * 12;
  if (full <= 0) return 0;
  return Math.max(0, Math.round(((full - annual) / full) * 100));
}

/* ------------------------------------------------------------------ csv */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else if (ch !== "\r") field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
  }
  return rows;
}

export function toCsv(columns: string[], rows: (string | number | null | undefined)[][]): string {
  const escape = (value: string | number | null | undefined) => {
    const s = value === null || value === undefined ? "" : String(value);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "business";
}

export function formatMoney(value: number, currency = "AED"): string {
  try {
    return new Intl.NumberFormat("en-AE", { style: "currency", currency, maximumFractionDigits: 2 }).format(value || 0);
  } catch {
    return `${currency} ${(value || 0).toFixed(2)}`;
  }
}

/** VAT is added on top of the plan price. Rates are percentages (5 = 5%). */
export function invoiceTotals(subtotal: number, vatRate: number) {
  const sub = round(Math.max(0, subtotal || 0), 2);
  const rate = round(Math.max(0, Math.min(100, Number.isFinite(vatRate) ? vatRate : 0)), 2);
  const vatAmount = round((sub * rate) / 100, 2);
  return { subtotal: sub, vatRate: rate, vatAmount, total: round(sub + vatAmount, 2) };
}

/** Split a VAT-inclusive total into net + tax (used for provider invoices that charge a gross amount). */
export function invoiceTotalsFromGross(total: number, vatRate: number) {
  const gross = round(Math.max(0, total || 0), 2);
  const rate = round(Math.max(0, Math.min(100, Number.isFinite(vatRate) ? vatRate : 0)), 2);
  const subtotal = round(gross / (1 + rate / 100), 2);
  return { subtotal, vatRate: rate, vatAmount: round(gross - subtotal, 2), total: gross };
}

export function formatNumber(value: number, digits = 2): string {
  return new Intl.NumberFormat("en-AE", { maximumFractionDigits: digits }).format(value || 0);
}
