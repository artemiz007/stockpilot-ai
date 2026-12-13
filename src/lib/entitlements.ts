import "server-only";
import { sqlOne } from "@/lib/db";
import { computeEntitlements, type Entitlements, type SubscriptionStatus } from "@/lib/domain";

/**
 * One place that turns the stored plan + subscription into entitlements.
 * Session code and delivery code share it, so a plan gate can never drift.
 */
export async function loadEntitlements(businessId: string): Promise<{
  plan: any | null;
  subscription: any | null;
  entitlements: Entitlements;
}> {
  const row = await sqlOne<any>(
    `select s.*, p.id as plan_id, p.code, p.name as plan_name, p.product_limit, p.staff_limit,
            p.ai_enabled, p.whatsapp_enabled, p.advanced_analytics, p.team_chat_enabled, p.trial_days, p.monthly_price, p.annual_price, p.currency as plan_currency
     from subscriptions s join plans p on p.id = s.plan_id
     where s.business_id = $1`,
    [businessId],
  );
  if (!row) {
    return { plan: null, subscription: null, entitlements: computeEntitlements(null, null) };
  }
  const plan = {
    code: row.code,
    name: row.plan_name,
    product_limit: row.product_limit,
    staff_limit: row.staff_limit,
    ai_enabled: row.ai_enabled,
    whatsapp_enabled: row.whatsapp_enabled,
    advanced_analytics: row.advanced_analytics,
    team_chat_enabled: row.team_chat_enabled,
    trial_days: row.trial_days,
    monthly_price: Number(row.monthly_price),
    annual_price: Number(row.annual_price),
    currency: row.plan_currency,
  };
  const subscription = { ...row, status: row.status as SubscriptionStatus };
  return { plan, subscription, entitlements: computeEntitlements(plan, subscription) };
}
