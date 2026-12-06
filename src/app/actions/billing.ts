"use server";

import { redirect } from "next/navigation";
import { requireBusiness, requireOwner } from "@/lib/auth";
import {
  BillingError,
  billingPortalUrl,
  cancelSubscription,
  changePlanInternal,
  createCheckoutSession,
  resumeSubscription,
} from "@/lib/billing";
import { audit } from "@/lib/audit";

type Result = { error?: string; ok?: boolean; message?: string };

export async function checkoutAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireOwner();
  const planCode = String(formData.get("plan") || "");
  const interval = String(formData.get("interval") || "month") === "year" ? "year" : "month";
  const origin = process.env.APP_ORIGIN || "http://localhost:3000";

  try {
    const session = await createCheckoutSession({
      businessId: ctx.business.id,
      planCode,
      interval,
      customerEmail: ctx.user.email,
      successUrl: `${origin}/billing`,
      cancelUrl: `${origin}/billing?canceled=1`,
    });
    redirect(session.url);
  } catch (error: any) {
    if (error instanceof BillingError) return { error: error.message };
    if (error?.digest?.startsWith?.("NEXT_REDIRECT")) throw error;
    return { error: `Could not start checkout: ${error?.message ?? error}` };
  }
}

export async function cancelSubscriptionAction(_prev: Result | null): Promise<Result> {
  const ctx = await requireOwner();
  try {
    await cancelSubscription(ctx.business.id);
    return { ok: true, message: "Subscription cancelled. Access continues until the end of the current period." };
  } catch (error: any) {
    if (error instanceof BillingError) return { error: error.message };
    return { error: "Could not cancel the subscription. Contact support if this persists." };
  }
}

export async function resumeSubscriptionAction(_prev: Result | null): Promise<Result> {
  const ctx = await requireOwner();
  await resumeSubscription(ctx.business.id);
  return { ok: true, message: "Cancellation reversed — the subscription will renew normally." };
}

export async function changePlanAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireOwner();
  const planCode = String(formData.get("plan") || "");
  const interval = String(formData.get("interval") || "month") === "year" ? "year" : "month";
  if (!["starter", "business", "professional"].includes(planCode)) return { error: "Unknown plan" };

  if (["stripe", "paddle"].includes(String(ctx.subscription?.provider)) && billingConfiguredForCheckout()) {
    return { error: "Your subscription is billed by card. Use “Change plan” below to start a secure checkout for the new plan." };
  }

  await changePlanInternal(ctx.business.id, planCode, interval);
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "billing.plan_changed_self_service",
    metadata: { planCode, interval },
  });
  redirect("/billing?changed=1");
}

export async function portalAction(): Promise<void> {
  const ctx = await requireOwner();
  const origin = process.env.APP_ORIGIN || "http://localhost:3000";
  const url = await billingPortalUrl(ctx.business.id, `${origin}/billing`).catch(() => null);
  if (url) redirect(url);
  redirect("/billing?portal=unavailable");
}

function billingConfiguredForCheckout(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY || process.env.PADDLE_API_KEY);
}
