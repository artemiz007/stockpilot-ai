import "server-only";
import Stripe from "stripe";
import { sql, sqlOne, execute, transaction } from "@/lib/db";
import { nextPeriodEnd, computeEntitlements, invoiceTotals, invoiceTotalsFromGross, round } from "@/lib/domain";
import { audit } from "@/lib/audit";
import { notifyOwner } from "@/lib/notifications";
import {
  createPaddleCheckout,
  createPaddlePortalSession,
  paddleConfigured,
  paddleSetCancelAtPeriodEnd,
  verifyPaddleSignature,
  type BillingInterval,
} from "@/lib/paddle";

/** Billing is modular: the provider adapter lives here so a local payment provider (e.g. Telr/Network) can be added. */

export class BillingError extends Error {
  code: "not_configured" | "invalid" | "provider_error";
  constructor(message: string, code: "not_configured" | "invalid" | "provider_error" = "invalid") {
    super(message);
    this.code = code;
  }
}

let stripeClient: Stripe | null = null;

function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/** True when *some* card provider is wired up — Paddle is the live path today. */
export function billingConfigured(): boolean {
  return stripeConfigured() || paddleConfigured();
}

/**
 * True when the upgrade button can actually do something: a real card checkout,
 * or the documented development fallback that activates a plan without payment.
 */
export function checkoutAvailable(): boolean {
  return billingConfigured() || process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_BILLING === "true";
}

/**
 * VAT on StockPilot's own subscription invoices is a platform setting, never a
 * customer setting — a tenant must not be able to zero out the tax on our invoice.
 *
 * VAT is only charged when a seller TRN (tax registration number) is configured.
 * A platform that is not registered for VAT must not add VAT to its invoices, so
 * the rate is forced to 0 rather than trusting a stale PLATFORM_VAT_RATE value.
 */
export function platformVatRate(): number {
  if (!(process.env.PLATFORM_TRN || "").trim()) return 0;
  const parsed = Number(process.env.PLATFORM_VAT_RATE ?? 5);
  if (!Number.isFinite(parsed)) return 5;
  return Math.max(0, Math.min(100, parsed));
}

function stripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new BillingError("Card payments are not configured yet. Add STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET (see README).", "not_configured");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2024-12-18.acacia" as any });
  }
  return stripeClient;
}

export async function listPlans() {
  return sql<any>(
    `select id, code, name, description, monthly_price, annual_price, currency, product_limit, staff_limit,
            features, ai_enabled, whatsapp_enabled, advanced_analytics, team_chat_enabled, trial_days, is_active, sort_order, updated_at
     from plans where is_active = true order by sort_order asc`,
  ).then((rows) =>
    rows.map((r) => ({
      ...r,
      monthly_price: Number(r.monthly_price),
      annual_price: Number(r.annual_price),
      features: Array.isArray(r.features) ? r.features : JSON.parse(r.features || "[]"),
    })),
  );
}

export async function getPlanByCode(code: string) {
  return sqlOne<any>(`select * from plans where code = $1`, [code]);
}

/** Internal trial — used at signup/onboarding. No card required; the plan limits apply immediately. */
export async function startTrial(businessId: string, planCode: string) {
  const plan = await getPlanByCode(planCode);
  if (!plan) throw new BillingError("Plan not found", "invalid");
  const trialEnds = new Date(Date.now() + Number(plan.trial_days || 14) * 86_400_000);
  await execute(
    `insert into subscriptions (business_id, plan_id, status, billing_interval, provider, trial_ends_at, current_period_start, current_period_end)
     values ($1,$2,'trialing','month','internal',$3,now(),$3)
     on conflict (business_id) do update set plan_id=$2, status='trialing', trial_ends_at=$3, current_period_end=$3, updated_at=now()`,
    [businessId, plan.id, trialEnds.toISOString()],
  );
  return { trialEnds };
}

export async function createCheckoutSession(input: {
  businessId: string;
  planCode: string;
  interval: "month" | "year";
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ url: string; simulated: boolean }> {
  const plan = await getPlanByCode(input.planCode);
  if (!plan) throw new BillingError("Plan not found", "invalid");

  if (paddleConfigured()) {
    let checkout: { url: string; transactionId: string };
    try {
      checkout = await createPaddleCheckout({
        businessId: input.businessId,
        planCode: input.planCode,
        interval: input.interval as BillingInterval,
      });
    } catch (error: any) {
      // Paddle refuses to create a checkout until the seller account finishes
      // onboarding, and it can also refuse a paused/unapproved catalogue. The
      // provider text is for our logs, not for a tenant's screen.
      console.error("paddle checkout failed", error?.message ?? error);
      throw new BillingError(
        "Card payments are not available yet — the payment provider account is still being finalised. Please try again later.",
        "provider_error",
      );
    }
    await audit({
      businessId: input.businessId,
      action: "billing.checkout_started",
      entity: "plan",
      entityId: input.planCode,
      metadata: { interval: input.interval, provider: "paddle", transactionId: checkout.transactionId },
    });
    return { url: checkout.url, simulated: false };
  }

  if (!billingConfigured()) {
    // Development fallback: activate the plan locally so the workflow is testable end-to-end.
    if (process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_BILLING === "true") {
      await activateSubscription({
        businessId: input.businessId,
        planCode: input.planCode,
        interval: input.interval,
        provider: "dev",
        note: "Activated by development billing fallback (no payment taken).",
      });
      return { url: `${input.successUrl}?dev_activated=1`, simulated: true };
    }
    throw new BillingError("Card payments are not configured yet.", "not_configured");
  }

  const price = input.interval === "year" ? Number(plan.annual_price) : Number(plan.monthly_price);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer_email: input.customerEmail,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: String(plan.currency || "USD").toLowerCase(),
          unit_amount: Math.round(price * 100),
          recurring: { interval: input.interval },
          product_data: { name: `StockPilot AI — ${plan.name}`, description: `${plan.product_limit} products` },
        },
      },
    ],
    subscription_data: {
      metadata: { business_id: input.businessId, plan_code: input.planCode, interval: input.interval },
    },
    metadata: { business_id: input.businessId, plan_code: input.planCode },
    client_reference_id: input.businessId,
  });
  if (!session.url) throw new BillingError("Stripe did not return a checkout URL", "provider_error");
  await audit({
    businessId: input.businessId,
    action: "billing.checkout_started",
    entity: "plan",
    entityId: input.planCode,
    metadata: { interval: input.interval, sessionId: session.id },
  });
  return { url: session.url, simulated: false };
}

export async function activateSubscription(input: {
  businessId: string;
  planCode: string;
  interval: "month" | "year";
  provider: string;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  periodEnd?: Date | null;
  planId?: string;
  note?: string;
  /**
   * Gross amount the provider actually charged, when it is known. A discounted
   * checkout can charge 0, so the invoice must reflect the payment, not the
   * plan's list price. Omit only when no payment was taken (trial / dev mode).
   */
  amountPaid?: number | null;
  currency?: string | null;
}) {
  const plan = input.planId
    ? await sqlOne<any>(`select * from plans where id=$1`, [input.planId])
    : await getPlanByCode(input.planCode);
  if (!plan) throw new BillingError("Plan not found", "invalid");
  const now = new Date();
  const periodEnd = input.periodEnd ?? nextPeriodEnd(now, input.interval);
  const price = input.interval === "year" ? Number(plan.annual_price) : Number(plan.monthly_price);
  const charged = input.amountPaid === undefined || input.amountPaid === null ? null : Number(input.amountPaid);
  const totals =
    charged === null || !Number.isFinite(charged)
      ? invoiceTotals(price, platformVatRate())
      : invoiceTotalsFromGross(charged, platformVatRate());
  const currency = String(input.currency || plan.currency || "USD").toUpperCase();

  await transaction(async (tx) => {
    await tx.query(
      `insert into subscriptions (business_id, plan_id, status, billing_interval, provider, provider_customer_id,
          provider_subscription_id, trial_ends_at, current_period_start, current_period_end, cancel_at_period_end, canceled_at)
       values ($1,$2,'active',$3,$4,$5,$6,null,$7,$8,false,null)
       on conflict (business_id) do update set
         plan_id=$2, status='active', billing_interval=$3, provider=$4,
         provider_customer_id=coalesce($5, subscriptions.provider_customer_id),
         provider_subscription_id=coalesce($6, subscriptions.provider_subscription_id),
         trial_ends_at=null, current_period_start=$7, current_period_end=$8,
         cancel_at_period_end=false, canceled_at=null, updated_at=now()`,
      [
        input.businessId,
        plan.id,
        input.interval,
        input.provider,
        input.providerCustomerId ?? null,
        input.providerSubscriptionId ?? null,
        now.toISOString(),
        periodEnd.toISOString(),
      ],
    );
    await tx.query(
      `insert into invoices (business_id, subscription_id, number, amount, subtotal, vat_amount, vat_rate, currency, status, period_start, period_end, metadata)
       select $1, s.id, $2, $3, $4, $5, $6, $7, 'paid', $8, $9, $10 from subscriptions s where s.business_id=$1`,
      [
        input.businessId,
        `INV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        totals.total,
        totals.subtotal,
        totals.vatAmount,
        totals.vatRate,
        currency,
        now.toISOString(),
        periodEnd.toISOString(),
        JSON.stringify({
          plan: plan.code,
          interval: input.interval,
          provider: input.provider,
          note: input.note ?? null,
          charged: totals.total,
        }),
      ],
    );
  });

  await audit({
    businessId: input.businessId,
    action: "billing.subscription_activated",
    entity: "subscription",
    metadata: { plan: plan.code, interval: input.interval, provider: input.provider },
  });
  await notifyOwner(input.businessId, {
    category: "system",
    title: `Subscription active — ${plan.name}`,
    body: `Your ${plan.name} plan is active (${input.interval === "year" ? "annual" : "monthly"}). Next renewal: ${periodEnd.toDateString()}.`,
  });
}

export async function cancelSubscription(businessId: string) {
  const sub = await sqlOne<any>(`select * from subscriptions where business_id=$1`, [businessId]);
  if (!sub) throw new BillingError("No subscription found", "invalid");
  if (sub.provider === "stripe" && sub.provider_subscription_id && stripeConfigured()) {
    await stripe().subscriptions.update(sub.provider_subscription_id, { cancel_at_period_end: true });
  }
  if (sub.provider === "paddle" && sub.provider_subscription_id && paddleConfigured()) {
    try {
      await paddleSetCancelAtPeriodEnd(sub.provider_subscription_id, true);
    } catch (error: any) {
      console.error("paddle cancel failed", error?.message ?? error);
      throw new BillingError(
        "The payment provider could not schedule the cancellation. Try again in a moment, or contact support with this code: PADDLE_CANCEL_FAILED.",
        "provider_error",
      );
    }
  }
  await execute(
    `update subscriptions set cancel_at_period_end=true, canceled_at=now(), updated_at=now() where business_id=$1`,
    [businessId],
  );
  await audit({ businessId, action: "billing.cancel_requested", entity: "subscription", entityId: sub.id });
}

export async function resumeSubscription(businessId: string) {
  const sub = await sqlOne<any>(`select * from subscriptions where business_id=$1`, [businessId]);
  if (!sub) throw new BillingError("No subscription found");
  if (sub.provider === "stripe" && sub.provider_subscription_id && stripeConfigured()) {
    await stripe().subscriptions.update(sub.provider_subscription_id, { cancel_at_period_end: false });
  }
  if (sub.provider === "paddle" && sub.provider_subscription_id && paddleConfigured()) {
    await paddleSetCancelAtPeriodEnd(sub.provider_subscription_id, false);
  }
  await execute(`update subscriptions set cancel_at_period_end=false, canceled_at=null, updated_at=now() where business_id=$1`, [
    businessId,
  ]);
}

/** Immediate plan change for internal/dev or admin use. Card-backed changes should go through checkout. */
export async function changePlanInternal(businessId: string, planCode: string, interval: "month" | "year" = "month") {
  const plan = await getPlanByCode(planCode);
  if (!plan) throw new BillingError("Plan not found");
  const sub = await sqlOne<any>(`select * from subscriptions where business_id=$1`, [businessId]);
  if (!sub) {
    await startTrial(businessId, planCode);
    return;
  }
  await execute(
    `update subscriptions set plan_id=$2, billing_interval=$3, current_period_end=case when status='active' then $4 else current_period_end end, updated_at=now()
     where business_id=$1`,
    [businessId, plan.id, interval, nextPeriodEnd(new Date(), interval).toISOString()],
  );
  await audit({ businessId, action: "billing.plan_changed", entity: "plan", entityId: planCode, metadata: { interval } });
}

export async function billingPortalUrl(businessId: string, returnUrl: string): Promise<string | null> {
  const sub = await sqlOne<any>(
    `select provider, provider_customer_id, provider_subscription_id
       from subscriptions where business_id=$1`,
    [businessId],
  );
  if (!sub?.provider_customer_id) return null;

  // Paddle subscriptions belong in Paddle's portal — never hand the customer id
  // of one provider to another provider's API.
  if (sub.provider === "paddle") {
    if (!paddleConfigured()) return null;
    return createPaddlePortalSession(
      sub.provider_customer_id,
      sub.provider_subscription_id ? [sub.provider_subscription_id] : [],
    );
  }

  if (!stripeConfigured()) return null;
  const session = await stripe().billingPortal.sessions.create({ customer: sub.provider_customer_id, return_url: returnUrl });
  return session.url;
}

/* -------------------------------------------------------------- webhooks */

export function verifyStripeSignature(rawBody: string, signature: string | null): Stripe.Event {
  if (!process.env.STRIPE_WEBHOOK_SECRET) throw new BillingError("STRIPE_WEBHOOK_SECRET is not set", "not_configured");
  if (!signature) throw new BillingError("Missing stripe-signature header", "invalid");
  try {
    return stripe().webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error: any) {
    throw new BillingError(`Invalid webhook signature: ${error?.message ?? error}`, "invalid");
  }
}

const STATUS_MAP: Record<string, string> = {
  active: "active",
  trialing: "trialing",
  past_due: "past_due",
  canceled: "canceled",
  unpaid: "past_due",
  incomplete: "incomplete",
  incomplete_expired: "canceled",
  paused: "paused",
};

/**
 * Idempotent webhook processing: the (provider, event_id) unique index means a replayed
 * event is recorded once and never applies twice.
 */
export async function processStripeEvent(event: Stripe.Event): Promise<{ status: "processed" | "ignored" | "duplicate"; note?: string }> {
  const claimed = await sql<{ id: string }>(
    `insert into payment_events (provider, event_id, type, payload, status)
     values ('stripe', $1, $2, $3, 'processed')
     on conflict (provider, event_id) do nothing returning id`,
    [event.id, event.type, JSON.stringify(event as any)],
  );
  if (claimed.length === 0) return { status: "duplicate" };

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const businessId = session.metadata?.business_id || session.client_reference_id;
        const planCode = session.metadata?.plan_code;
        if (!businessId || !planCode) return { status: "ignored", note: "missing metadata" };
        const interval = (session.metadata?.interval as "month" | "year") || "month";
        const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
        let periodEnd: Date | null = null;
        if (subscriptionId) {
          const sub = await stripe().subscriptions.retrieve(subscriptionId);
          periodEnd = new Date((sub as any).current_period_end * 1000);
        }
        await activateSubscription({
          businessId,
          planCode,
          interval,
          provider: "stripe",
          providerCustomerId: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
          providerSubscriptionId: subscriptionId ?? null,
          periodEnd,
        });
        return { status: "processed" };
      }
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const businessId = sub.metadata?.business_id;
        if (!businessId) return { status: "ignored", note: "missing business metadata" };
        const status = STATUS_MAP[sub.status] || "past_due";
        const planCode = sub.metadata?.plan_code;
        const periodEnd = new Date((sub as any).current_period_end * 1000);
        if (planCode) {
          const plan = await getPlanByCode(planCode);
          if (plan) {
            await execute(
              `update subscriptions set plan_id=$2, status=$3, current_period_end=$4, cancel_at_period_end=$5,
                 provider='stripe', provider_subscription_id=$6,
                 provider_customer_id=coalesce(provider_customer_id, $7), updated_at=now()
               where business_id=$1`,
              [
                businessId,
                plan.id,
                status,
                periodEnd.toISOString(),
                Boolean(sub.cancel_at_period_end),
                sub.id,
                typeof sub.customer === "string" ? sub.customer : null,
              ],
            );
          }
        }
        if (status === "past_due") {
          await notifyOwner(businessId, {
            category: "system",
            title: "Payment failed — action needed",
            body: "We could not charge your card for the StockPilot AI subscription. Update your payment method in Billing to keep full access. Your data is safe and remains readable.",
          });
        }
        return { status: "processed" };
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const businessId = sub.metadata?.business_id;
        if (!businessId) return { status: "ignored" };
        await execute(`update subscriptions set status='canceled', canceled_at=now(), updated_at=now() where business_id=$1`, [businessId]);
        await audit({ businessId, action: "billing.subscription_canceled", entity: "subscription", entityId: sub.id });
        return { status: "processed" };
      }
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const customer = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
        const subRow = customer
          ? await sqlOne<any>(`select s.*, b.id as business_id from subscriptions s join businesses b on b.id=s.business_id where s.provider_customer_id=$1`, [customer])
          : null;
        if (!subRow) return { status: "ignored", note: "no matching subscription" };
        const periodEnd = (invoice as any).lines?.data?.[0]?.period?.end
          ? new Date((invoice as any).lines.data[0].period.end * 1000)
          : nextPeriodEnd(new Date(), subRow.billing_interval);
        await execute(
          `update subscriptions set status='active', current_period_start=now(), current_period_end=$2, updated_at=now() where id=$1`,
          [subRow.id, periodEnd.toISOString()],
        );
        const grossPaid = (invoice.amount_paid ?? invoice.total ?? 0) / 100;
        const netSubtotal = typeof (invoice as any).subtotal === "number" ? (invoice as any).subtotal / 100 : grossPaid;
        const taxAmount = typeof (invoice as any).tax === "number" ? (invoice as any).tax / 100 : round(grossPaid - netSubtotal, 2);
        const taxRate = netSubtotal > 0 ? round((taxAmount / netSubtotal) * 100, 2) : 0;
        await execute(
          `insert into invoices (business_id, subscription_id, provider_invoice_id, number, amount, subtotal, vat_amount, vat_rate, currency, status, period_start, period_end, metadata)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'paid',now(),$10,$11)
           on conflict do nothing`,
          [
            subRow.business_id,
            subRow.id,
            invoice.id,
            invoice.number || `INV-${invoice.id.slice(-8)}`,
            grossPaid,
            netSubtotal,
            taxAmount,
            taxRate,
            String(invoice.currency || "usd").toUpperCase(),
            periodEnd.toISOString(),
            JSON.stringify({ hosted_invoice_url: invoice.hosted_invoice_url ?? null }),
          ],
        ).catch(async () => {
          // no unique constraint on provider_invoice_id — guard duplicates manually
          const exists = await sqlOne(`select 1 from invoices where provider_invoice_id=$1`, [invoice.id]);
          if (!exists) throw new Error("invoice insert failed");
        });
        return { status: "processed" };
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customer = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
        if (customer) {
          const subRow = await sqlOne<any>(`select business_id from subscriptions where provider_customer_id=$1`, [customer]);
          if (subRow) {
            await execute(`update subscriptions set status='past_due', updated_at=now() where business_id=$1`, [subRow.business_id]);
            await notifyOwner(subRow.business_id, {
              category: "system",
              title: "Payment failed",
              body: `Invoice ${invoice.number || invoice.id} could not be paid. Access continues in read-only mode until payment succeeds.`,
            });
          }
        }
        return { status: "processed" };
      }
      default:
        return { status: "ignored", note: event.type };
    }
  } catch (error: any) {
    await execute(`update payment_events set status='failed', error=$2 where event_id=$1 and provider='stripe'`, [
      event.id,
      String(error?.message ?? error),
    ]);
    throw error;
  }
}

/* -------------------------------------------------------- paddle webhooks */

/**
 * Does this subscription status grant paid access?
 *
 * Only the real status counts. A scheduled change (cancel or pause at the end of
 * the period) does not revoke access, because the customer has paid for the
 * current period. Access ends when Paddle actually reports "canceled".
 */
export function subscriptionGrantsAccess(status: string | null | undefined): boolean {
  return status === "active" || status === "trialing";
}

/** Reads the mirrored subscription and says whether it grants paid access now. */
export async function hasPaidAccess(businessId: string): Promise<boolean> {
  const row = await sqlOne<{ status: string }>(`select status from subscriptions where business_id=$1`, [businessId]);
  return subscriptionGrantsAccess(row?.status);
}

const PADDLE_STATUS_MAP: Record<string, string> = {
  active: "active",
  trialing: "trialing",
  past_due: "past_due",
  paused: "paused",
  canceled: "canceled",
};

function paddleEventBusinessId(data: any): string | null {
  return data?.custom_data?.business_id ?? null;
}

/**
 * Applies a Paddle event once. Paddle signs the raw body, so the caller has
 * already verified the signature; everything here is still validated, and
 * unknown events are recorded and ignored rather than failing the delivery.
 */
export async function processPaddleEvent(event: {
  event_id?: string;
  event_type?: string;
  data?: any;
}): Promise<{ status: "processed" | "ignored" | "duplicate"; note?: string }> {
  const eventId = event?.event_id;
  const eventType = event?.event_type;
  if (!eventId || !eventType) return { status: "ignored", note: "missing event id or type" };

  const claimed = await sql<{ id: string }>(
    `insert into payment_events (provider, event_id, type, payload, status)
     values ('paddle', $1, $2, $3, 'processed')
     on conflict (provider, event_id) do nothing returning id`,
    [eventId, eventType, JSON.stringify(event)],
  );
  if (claimed.length === 0) {
    // Paddle retries a delivery it did not get a 2xx for. If our earlier attempt
    // failed, run it again instead of dropping the event as a duplicate.
    const retried = await sql<{ id: string }>(
      `update payment_events set status='processed', error=null
        where provider='paddle' and event_id=$1 and status='failed' returning id`,
      [eventId],
    );
    if (retried.length === 0) return { status: "duplicate" };
  }

  try {
    switch (eventType) {
      case "transaction.completed": {
        const data = event.data ?? {};
        const businessId = paddleEventBusinessId(data);
        const planCode = data.custom_data?.plan_code;
        if (!businessId || !planCode) return { status: "ignored", note: "missing custom_data" };
        const interval: "month" | "year" = data.custom_data?.interval === "year" ? "year" : "month";
        const periodEnd = data.billing_period?.ends_at ? new Date(data.billing_period.ends_at) : null;
        const plan = await getPlanByCode(planCode);
        if (!plan) return { status: "ignored", note: `unknown plan ${planCode}` };
        await activateSubscription({
          businessId,
          planCode,
          interval,
          provider: "paddle",
          providerCustomerId: data.customer_id ?? null,
          providerSubscriptionId: data.subscription_id ?? null,
          periodEnd,
          planId: plan.id,
          // Paddle reports money as minor-unit strings; grand_total is what the
          // customer was actually charged, after any discount.
          amountPaid:
            data.details?.totals?.grand_total === null || data.details?.totals?.grand_total === undefined
              ? null
              : Number(data.details.totals.grand_total) / 100,
          currency: data.currency_code ?? null,
        });
        return { status: "processed" };
      }

      case "subscription.created":
      case "subscription.updated":
      case "subscription.canceled": {
        const data = event.data ?? {};
        if (!data.id) return { status: "ignored", note: "missing subscription id" };
        const existing = await sqlOne<any>(`select business_id from subscriptions where provider_subscription_id=$1`, [data.id]);
        const businessId = paddleEventBusinessId(data) ?? existing?.business_id ?? null;
        if (!businessId) return { status: "ignored", note: "no matching subscription" };

        const status = PADDLE_STATUS_MAP[String(data.status)] ?? "past_due";
        const planCode = data.custom_data?.plan_code;
        const plan = planCode ? await getPlanByCode(planCode) : null;
        const periodEnd = data.current_billing_period?.ends_at ? new Date(data.current_billing_period.ends_at) : null;
        const cancelAtPeriodEnd = eventType === "subscription.canceled" ? true : data.scheduled_change?.action === "cancel";

        await execute(
          `update subscriptions set status=$2, plan_id=coalesce($3, plan_id),
             current_period_end=coalesce($4, current_period_end), provider='paddle',
             provider_subscription_id=$5, provider_customer_id=coalesce($6, provider_customer_id),
             cancel_at_period_end=$7,
             canceled_at=case when $2='canceled' then now() else null end, updated_at=now()
           where business_id=$1`,
          [
            businessId,
            status,
            plan?.id ?? null,
            periodEnd ? periodEnd.toISOString() : null,
            data.id,
            data.customer_id ?? null,
            cancelAtPeriodEnd,
          ],
        );

        if (status === "past_due") {
          await notifyOwner(businessId, {
            category: "system",
            title: "Payment failed — action needed",
            body: "We could not charge your card for the StockPilot AI subscription. Update your payment method to keep full access. Your data is safe and remains readable.",
          });
        }
        return { status: "processed" };
      }

      case "customer.created":
      case "customer.updated": {
        const data = event.data ?? {};
        if (!data.id) return { status: "ignored", note: "missing customer id" };
        // customer.* events carry no custom_data, so fall back to the business
        // that already owns this Paddle customer id.
        const linked = await sqlOne<{ business_id: string }>(
          `select business_id from subscriptions where provider_customer_id=$1 limit 1`,
          [data.id],
        );
        // Upsert on the Paddle id: deliveries are at-least-once, so a repeat
        // must update the same row instead of adding a second customer.
        await execute(
          `insert into customers (customer_id, email, business_id)
           values ($1,$2,$3)
           on conflict (customer_id) do update set
             email = excluded.email,
             business_id = coalesce(customers.business_id, excluded.business_id),
             updated_at = now()`,
          [data.id, String(data.email ?? ""), paddleEventBusinessId(data) ?? linked?.business_id ?? null],
        );
        return { status: "processed" };
      }

      case "transaction.payment_failed": {
        const data = event.data ?? {};
        const existing = await sqlOne<any>(`select business_id from subscriptions where provider_customer_id=$1`, [
          data.customer_id,
        ]);
        const businessId = paddleEventBusinessId(data) ?? existing?.business_id ?? null;
        if (!businessId) return { status: "ignored", note: "no matching business" };
        await execute(`update subscriptions set status='past_due', updated_at=now() where business_id=$1`, [businessId]);
        await notifyOwner(businessId, {
          category: "system",
          title: "Payment failed",
          body: `Payment ${data.id ?? ""} could not be completed. Access continues in read-only mode until payment succeeds.`,
        });
        return { status: "processed" };
      }

      default:
        return { status: "ignored", note: eventType };
    }
  } catch (error: any) {
    await execute(`update payment_events set status='failed', error=$2 where event_id=$1 and provider='paddle'`, [
      eventId,
      String(error?.message ?? error),
    ]);
    throw error;
  }
}

/** Re-exported so the route (and tests) use one implementation. */
export function verifyPaddleWebhookSignature(rawBody: string, signature: string | null): boolean {
  return verifyPaddleSignature(rawBody, signature);
}

export async function subscriptionSummary(businessId: string) {
  const row = await sqlOne<any>(
    `select s.*, p.code, p.name as plan_name, p.monthly_price, p.annual_price, p.product_limit, p.staff_limit,
            p.ai_enabled, p.whatsapp_enabled, p.advanced_analytics, p.team_chat_enabled, p.currency as plan_currency
     from subscriptions s join plans p on p.id=s.plan_id where s.business_id=$1`,
    [businessId],
  );
  if (!row) return null;
  const entitlements = computeEntitlements(
    {
      code: row.code,
      name: row.plan_name,
      product_limit: row.product_limit,
      staff_limit: row.staff_limit,
      ai_enabled: row.ai_enabled,
      whatsapp_enabled: row.whatsapp_enabled,
      advanced_analytics: row.advanced_analytics,
      team_chat_enabled: row.team_chat_enabled,
      trial_days: 0,
    },
    row,
  );
  return { row, entitlements };
}

export async function invoiceHistory(businessId: string) {
  return sql<any>(
    `select id, number, amount, subtotal, vat_amount, vat_rate, currency, status, issued_at, period_start, period_end, metadata
     from invoices where business_id=$1 order by issued_at desc limit 50`,
    [businessId],
  );
}
