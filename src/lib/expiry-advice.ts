/**
 * Turns "days to expiry" into an actionable markdown suggestion so alerts
 * and the expiry screen recommend what to do, not just what is expiring.
 *
 * Pure function — safe to call from server components and automation.
 */
export type ExpiryAdvice = {
  /** Suggested discount percentage (0 = no discount). */
  discountPercent: number;
  /** Short human label for the recommended action. */
  action: string;
  /** "high" | "medium" | "low" urgency for styling. */
  urgency: "high" | "medium" | "low";
};

export function expiryAdvice(daysRemaining: number): ExpiryAdvice {
  if (daysRemaining < 0) {
    return { discountPercent: 100, action: "Write off / remove from sale", urgency: "high" };
  }
  if (daysRemaining <= 3) {
    return { discountPercent: 50, action: "50% off or donate today", urgency: "high" };
  }
  if (daysRemaining <= 7) {
    return { discountPercent: 30, action: "30% off promotion", urgency: "high" };
  }
  if (daysRemaining <= 14) {
    return { discountPercent: 15, action: "15% off / bundle", urgency: "medium" };
  }
  if (daysRemaining <= 30) {
    return { discountPercent: 5, action: "5% off / move to front", urgency: "low" };
  }
  return { discountPercent: 0, action: "Monitor", urgency: "low" };
}

/** Estimated recoverable revenue if the suggestion is followed. */
export function recoverableValue(value: number, discountPercent: number): number {
  return Math.round(value * (1 - discountPercent / 100) * 100) / 100;
}