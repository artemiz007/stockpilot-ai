import { describe, expect, it } from "vitest";
import {
  allocateAcrossBatches,
  annualSavingPercent,
  computeEntitlements,
  dailyRunKey,
  evaluateExpiry,
  invoiceTotals,
  invoiceTotalsFromGross,
  isLowStock,
  monthlyRunKey,
  movementDelta,
  nextPeriodEnd,
  parseCsv,
  slugify,
  suggestReorder,
  toCsv,
  weeklyRunKey,
} from "@/lib/domain";

describe("stock movement direction", () => {
  it("adds inbound movements", () => {
    expect(movementDelta("received", 10)).toBe(10);
    expect(movementDelta("return", 4)).toBe(4);
  });

  it("subtracts outbound movements regardless of the sign supplied", () => {
    expect(movementDelta("sold", 3)).toBe(-3);
    expect(movementDelta("sold", -3)).toBe(-3);
    expect(movementDelta("damaged", 2)).toBe(-2);
    expect(movementDelta("expired", 5)).toBe(-5);
    expect(movementDelta("issued", 1)).toBe(-1);
  });

  it("treats adjustments as signed", () => {
    expect(movementDelta("adjustment", -7)).toBe(-7);
    expect(movementDelta("adjustment", 2)).toBe(2);
  });
});

describe("low stock detection", () => {
  it("triggers at or below the minimum", () => {
    expect(isLowStock(10, 10)).toBe(true);
    expect(isLowStock(9, 10)).toBe(true);
    expect(isLowStock(11, 10)).toBe(false);
  });

  it("never triggers when no minimum is configured", () => {
    expect(isLowStock(0, 0)).toBe(false);
  });
});

describe("batch allocation (FIFO by expiry)", () => {
  const batches = [
    { id: "late", quantity: 5, expiry_date: "2027-01-01", created_at: "2026-01-01" },
    { id: "early", quantity: 3, expiry_date: "2026-12-01", created_at: "2026-02-01" },
    { id: "none", quantity: 4, expiry_date: null, created_at: "2025-01-01" },
  ];

  it("consumes the soonest expiry first", () => {
    const { allocations, shortfall } = allocateAcrossBatches(batches, 5);
    expect(shortfall).toBe(0);
    expect(allocations).toEqual([
      { batch: expect.objectContaining({ id: "early" }), quantity: 3 },
      { batch: expect.objectContaining({ id: "late" }), quantity: 2 },
    ]);
  });

  it("falls back to batches without expiry only after dated ones", () => {
    const { allocations } = allocateAcrossBatches(batches, 9);
    expect(allocations.map((a) => a.batch.id)).toEqual(["early", "late", "none"]);
    expect(allocations[2].quantity).toBe(1);
  });

  it("reports a shortfall instead of over-allocating", () => {
    const { allocations, shortfall } = allocateAcrossBatches(batches, 20);
    expect(shortfall).toBe(8);
    expect(allocations.reduce((s, a) => s + a.quantity, 0)).toBe(12);
  });

  it("ignores empty batches", () => {
    const { allocations } = allocateAcrossBatches([{ id: "empty", quantity: 0 }, { id: "full", quantity: 2 }], 1);
    expect(allocations).toHaveLength(1);
    expect(allocations[0].batch.id).toBe("full");
  });
});

describe("expiry ladder", () => {
  const ladder = [30, 14, 7, 3, 0];

  it("returns nothing when no expiry is tracked", () => {
    expect(evaluateExpiry(null, ladder, new Date("2026-01-01"))).toEqual({ kind: "none" });
  });

  it("uses the smallest reached threshold, so an alert is not repeated daily", () => {
    const result = evaluateExpiry("2026-01-05", ladder, new Date("2026-01-01"));
    expect(result).toEqual({ kind: "expiring", daysRemaining: 4, thresholdDays: 7 });
  });

  it("does not alert before the first threshold", () => {
    expect(evaluateExpiry("2026-03-01", ladder, new Date("2026-01-01")).kind).toBe("none");
  });

  it("flags expired batches with negative days", () => {
    expect(evaluateExpiry("2025-12-30", ladder, new Date("2026-01-01"))).toEqual({ kind: "expired", daysRemaining: -2 });
  });

  it("alerts on the expiry day itself", () => {
    expect(evaluateExpiry("2026-01-01", ladder, new Date("2026-01-01"))).toEqual({
      kind: "expiring",
      daysRemaining: 0,
      thresholdDays: 0,
    });
  });

  it("honours a custom single-threshold ladder", () => {
    expect(evaluateExpiry("2026-01-10", [60], new Date("2026-01-01"))).toEqual({
      kind: "expiring",
      daysRemaining: 9,
      thresholdDays: 60,
    });
  });
});

describe("reorder suggestions", () => {
  const base = {
    productId: "p1",
    productName: "Milk",
    currentQuantity: 4,
    minStock: 10,
    maxStock: 40,
    avgDailyUsage: 3,
    leadTimeDays: 2,
    pendingOnOrder: 0,
    unitCost: 6.5,
  };

  it("targets the maximum level and subtracts stock on hand", () => {
    const suggestion = suggestReorder(base);
    expect(suggestion.targetStock).toBe(40);
    expect(suggestion.suggestedQuantity).toBe(36);
    expect(suggestion.basis).toBe("history");
    expect(suggestion.estimatedCost).toBe(234);
  });

  it("subtracts pending purchase order quantities", () => {
    const suggestion = suggestReorder({ ...base, pendingOnOrder: 20 });
    expect(suggestion.suggestedQuantity).toBe(16);
  });

  it("accounts for lead time when no maximum is configured", () => {
    const suggestion = suggestReorder({ ...base, maxStock: null, minStock: 10, avgDailyUsage: 5, leadTimeDays: 3 });
    expect(suggestion.targetStock).toBe(25);
    expect(suggestion.suggestedQuantity).toBe(21);
  });

  it("labels threshold-only suggestions when there is no usage history", () => {
    const suggestion = suggestReorder({ ...base, avgDailyUsage: 0, maxStock: null, minStock: 10, leadTimeDays: 4 });
    expect(suggestion.basis).toBe("threshold");
    expect(suggestion.daysOfCover).toBeNull();
    expect(suggestion.suggestedQuantity).toBe(16);
  });

  it("never suggests a negative order", () => {
    const suggestion = suggestReorder({ ...base, currentQuantity: 100 });
    expect(suggestion.suggestedQuantity).toBe(0);
  });
});

describe("run keys prevent duplicate scheduled work", () => {
  const at = new Date("2026-11-27T22:30:00Z"); // 02:30 next day in Dubai

  it("uses the business-local date", () => {
    expect(dailyRunKey("expiry_scan", at, "Asia/Dubai")).toBe("expiry_scan:2026-11-28");
    expect(dailyRunKey("expiry_scan", at, "UTC")).toBe("expiry_scan:2026-11-27");
  });

  it("produces one key per week", () => {
    const monday = weeklyRunKey("weekly_report", new Date("2026-11-30T01:00:00Z"), "UTC");
    const friday = weeklyRunKey("weekly_report", new Date("2026-12-04T01:00:00Z"), "UTC");
    expect(monday).toBe(friday);
    expect(monday).toMatch(/^weekly_report:\d{4}-W\d{2}$/);
  });

  it("produces one key per month", () => {
    expect(monthlyRunKey("monthly_report", new Date("2026-11-02T00:00:00Z"), "UTC")).toBe("monthly_report:2026-11");
  });
});

describe("entitlements", () => {
  const plan = {
    code: "business",
    name: "Business",
    product_limit: 1000,
    staff_limit: 5,
    ai_enabled: true,
    whatsapp_enabled: true,
    advanced_analytics: false,
    team_chat_enabled: true,
    trial_days: 14,
  };

  it("grants full access during an active trial", () => {
    const ent = computeEntitlements(plan, {
      status: "trialing",
      trial_ends_at: "2026-12-10T00:00:00Z",
    }, new Date("2026-12-01T00:00:00Z"));
    expect(ent.access).toBe("full");
    expect(ent.trialDaysLeft).toBe(9);
    expect(ent.aiEnabled).toBe(true);
    expect(ent.teamChat).toBe(true);
  });

  it("downgrades to read-only after the trial expires and disables paid features", () => {
    const ent = computeEntitlements(plan, { status: "trialing", trial_ends_at: "2026-11-01T00:00:00Z" }, new Date("2026-12-01T00:00:00Z"));
    expect(ent.access).toBe("read_only");
    expect(ent.aiEnabled).toBe(false);
    expect(ent.whatsappEnabled).toBe(false);
    expect(ent.teamChat).toBe(false);
  });

  it("keeps paid features for active subscriptions", () => {
    const ent = computeEntitlements(plan, { status: "active", current_period_end: "2027-01-01T00:00:00Z" }, new Date("2026-12-01"));
    expect(ent.access).toBe("full");
    expect(ent.status).toBe("active");
  });

  it("treats a long-expired paid period as past due", () => {
    const ent = computeEntitlements(plan, { status: "active", current_period_end: "2026-01-01T00:00:00Z" }, new Date("2026-12-01"));
    expect(ent.access).toBe("read_only");
  });

  it("follows the team chat flag on the plan row", () => {
    const off = computeEntitlements({ ...plan, team_chat_enabled: false }, { status: "active", current_period_end: "2027-01-01T00:00:00Z" }, new Date("2026-12-01"));
    expect(off.access).toBe("full");
    expect(off.teamChat).toBe(false);
  });

  it("returns no access without a plan", () => {
    expect(computeEntitlements(null, null).access).toBe("none");
  });
});

describe("pricing helpers", () => {
  it("computes the annual saving", () => {
    expect(annualSavingPercent(49, 490)).toBe(17);
    expect(annualSavingPercent(0, 0)).toBe(0);
  });

  it("advances periods correctly across year boundaries", () => {
    expect(nextPeriodEnd(new Date("2026-12-15T00:00:00Z"), "month").toISOString().slice(0, 10)).toBe("2027-01-15");
    expect(nextPeriodEnd(new Date("2026-12-15T00:00:00Z"), "year").toISOString().slice(0, 10)).toBe("2027-12-15");
  });
});

describe("CSV handling", () => {
  it("parses quoted fields, escaped quotes and CRLF", () => {
    const csv = 'name,sku,notes\r\n"Milk, 1L",MILK-1L,"Says ""fresh"""\r\nBread,BRD-1,\r\n';
    const rows = parseCsv(csv);
    expect(rows).toEqual([
      ["name", "sku", "notes"],
      ["Milk, 1L", "MILK-1L", 'Says "fresh"'],
      ["Bread", "BRD-1", ""],
    ]);
  });

  it("strips a UTF-8 BOM", () => {
    expect(parseCsv("\uFEFFname,sku\nMilk,M1")[0]).toEqual(["name", "sku"]);
  });

  it("escapes values when writing", () => {
    const csv = toCsv(["name", "note"], [["Milk, 1L", 'has "quotes"']]);
    expect(csv).toBe('name,note\n"Milk, 1L","has ""quotes"""');
  });

  it("slugifies business names", () => {
    expect(slugify("Fresh Mart — Al Barsha!")).toBe("fresh-mart-al-barsha");
    expect(slugify("!!!")).toBe("business");
  });
});

describe("invoice VAT", () => {
  it("adds VAT on top of the plan price", () => {
    expect(invoiceTotals(99, 5)).toEqual({ subtotal: 99, vatRate: 5, vatAmount: 4.95, total: 103.95 });
    expect(invoiceTotals(199, 5)).toEqual({ subtotal: 199, vatRate: 5, vatAmount: 9.95, total: 208.95 });
  });

  it("treats zero VAT as a plain amount", () => {
    expect(invoiceTotals(49, 0)).toEqual({ subtotal: 49, vatRate: 0, vatAmount: 0, total: 49 });
  });

  it("rounds to fils, not floating point noise", () => {
    expect(invoiceTotals(19.99, 5).vatAmount).toBe(1);
    expect(invoiceTotals(0.1, 5).vatAmount).toBe(0.01);
  });

  it("splits a gross amount back into net and tax", () => {
    expect(invoiceTotalsFromGross(103.95, 5)).toEqual({ subtotal: 99, vatRate: 5, vatAmount: 4.95, total: 103.95 });
  });
});
