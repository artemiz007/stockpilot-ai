import "server-only";
import { sqlOne, execute } from "@/lib/db";
import { nextPeriodEnd } from "@/lib/domain";
import { audit } from "@/lib/audit";

/**
 * Developer-only plan switching. Writes an active subscription that is not
 * backed by any card provider, so it takes no payment and creates no invoice.
 * Only call this after checking isDevTester() on the signed-in user.
 */
export async function activateTestPlan(businessId: string, planCode: string): Promise<void> {
  const plan = await sqlOne<{ id: string; code: string }>(
    `select id, code from plans where code = $1 and is_active = true`,
    [planCode],
  );
  if (!plan) throw new Error("Unknown plan");

  const start = new Date();
  const end = nextPeriodEnd(start, "month");

  await execute(
    `insert into subscriptions (business_id, plan_id, status, billing_interval, provider,
        provider_customer_id, provider_subscription_id, trial_ends_at, current_period_start,
        current_period_end, cancel_at_period_end, canceled_at)
     values ($1,$2,'active','month','devtest',null,null,null,$3,$4,false,null)
     on conflict (business_id) do update set
       plan_id = $2,
       status = 'active',
       billing_interval = 'month',
       provider = 'devtest',
       provider_customer_id = null,
       provider_subscription_id = null,
       trial_ends_at = null,
       current_period_start = $3,
       current_period_end = $4,
       cancel_at_period_end = false,
       canceled_at = null,
       updated_at = now()`,
    [businessId, plan.id, start.toISOString(), end.toISOString()],
  );

  await audit({
    businessId,
    action: "dev.test_plan_activated",
    entity: "plan",
    entityId: plan.code,
    metadata: { provider: "devtest", no_payment: true },
  });
}
