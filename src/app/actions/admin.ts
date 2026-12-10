"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth";
import { sql, sqlOne, execute } from "@/lib/db";
import { audit, setSetting } from "@/lib/audit";
import { runScheduledJob, SCHEDULED_JOBS, type JobName } from "@/lib/automation";
import { nextPeriodEnd } from "@/lib/domain";
import { notifyOwner } from "@/lib/notifications";

type Result = { error?: string; ok?: boolean; message?: string; saved?: any };

async function admin() {
  const user = await requireSuperAdmin();
  return user;
}

export async function setBusinessStatusAction(formData: FormData): Promise<void> {
  const adminUser = await admin();
  const businessId = String(formData.get("businessId") || "");
  const status = String(formData.get("status") || "active");
  if (!["active", "suspended", "closed"].includes(status)) return;

  await execute(`update businesses set status=$2, updated_at=now() where id=$1`, [businessId, status]);
  await audit({
    businessId,
    actorId: adminUser.id,
    actorEmail: adminUser.email,
    action: `admin.business_${status}`,
    entity: "business",
    entityId: businessId,
  });
  if (status === "suspended") {
    await notifyOwner(businessId, {
      category: "system",
      title: "Your workspace has been suspended",
      body: "Access to your StockPilot AI workspace has been paused by the platform administrator. Your data is retained. Reply to support@stockpilotai.trade to resolve it.",
    });
  }
  revalidatePath("/admin/customers");
  revalidatePath("/admin");
}

export async function adminSetPlanAction(formData: FormData): Promise<void> {
  const adminUser = await admin();
  const businessId = String(formData.get("businessId") || "");
  const planCode = String(formData.get("planCode") || "");
  const interval = String(formData.get("interval") || "month") === "year" ? "year" : "month";
  const extendTrialDays = Number(formData.get("extendTrialDays") || 0);

  const plan = await sqlOne<any>(`select * from plans where code=$1`, [planCode]);
  if (!plan) return;

  const sub = await sqlOne<any>(`select id from subscriptions where business_id=$1`, [businessId]);
  if (!sub) {
    const trialEnd = new Date(Date.now() + (extendTrialDays || plan.trial_days || 14) * 86_400_000);
    await execute(
      `insert into subscriptions (business_id, plan_id, status, billing_interval, provider, trial_ends_at, current_period_start, current_period_end)
       values ($1,$2,$3,$4,'admin',$5,now(),$5)`,
      [businessId, plan.id, extendTrialDays > 0 || plan.trial_days > 0 ? "trialing" : "active", interval, trialEnd.toISOString()],
    );
  } else {
    await execute(
      `update subscriptions set plan_id=$2, billing_interval=$3, updated_at=now(),
         status = case when $4 > 0 then 'trialing' else status end,
         trial_ends_at = case when $4 > 0 then now() + ($4 || ' days')::interval else trial_ends_at end,
         current_period_end = case when status='active' then $5 else current_period_end end
       where business_id=$1`,
      [businessId, plan.id, interval, String(extendTrialDays), nextPeriodEnd(new Date(), interval).toISOString()],
    );
  }

  await audit({
    businessId,
    actorId: adminUser.id,
    actorEmail: adminUser.email,
    action: "admin.plan_changed",
    entity: "subscription",
    entityId: businessId,
    metadata: { planCode, interval, extendTrialDays },
  });
  revalidatePath("/admin/customers");
  revalidatePath("/admin/subscriptions");
}

export async function updatePlanAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const adminUser = await admin();
  const id = String(formData.get("id") || "");
  const monthly = Number(formData.get("monthlyPrice"));
  const annual = Number(formData.get("annualPrice"));
  const productLimit = Number(formData.get("productLimit"));
  const staffLimit = Number(formData.get("staffLimit"));
  const trialDays = Number(formData.get("trialDays"));
  const teamChatEnabled = formData.get("teamChatEnabled") === "on";
  const isActive = formData.get("isActive") === "on";

  if (![monthly, annual, productLimit, staffLimit, trialDays].every((n) => Number.isFinite(n) && n >= 0)) {
    return { error: "All numbers must be zero or greater." };
  }
  if (annual > 0 && annual > monthly * 12) return { error: "Annual price should not exceed 12× the monthly price." };

  const current = await sqlOne<{ features: unknown }>(`select features from plans where id=$1`, [id]);
  if (!current) return { error: "That plan does not exist." };
  let currentFeatures: string[] = [];
  try {
    currentFeatures = Array.isArray(current.features)
      ? current.features.filter((feature): feature is string => typeof feature === "string")
      : JSON.parse(String(current.features ?? "[]"));
  } catch {
    currentFeatures = [];
  }
  if (!Array.isArray(currentFeatures)) currentFeatures = [];
  const features = currentFeatures.filter((feature) => feature !== "Team chat");
  if (teamChatEnabled) features.push("Team chat");

  await execute(
    `update plans set monthly_price=$2, annual_price=$3, product_limit=$4, staff_limit=$5, trial_days=$6, team_chat_enabled=$7, is_active=$8, features=$9, updated_at=now()
     where id=$1`,
    [id, monthly, annual, productLimit, staffLimit, trialDays, teamChatEnabled, isActive, JSON.stringify(features)],
  );
  await audit({ actorId: adminUser.id, actorEmail: adminUser.email, action: "admin.plan_updated", entity: "plan", entityId: id, metadata: { monthly, annual, productLimit } });
  revalidatePath("/admin/settings");
  revalidatePath("/pricing");
  return {
    ok: true,
    message: "Plan updated. New prices apply to new checkouts immediately.",
    saved: {
      at: Date.now(),
      monthly,
      annual,
      productLimit,
      staffLimit,
      trialDays,
      teamChatEnabled,
      isActive,
    },
  };
}

export async function updatePlatformSettingsAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const adminUser = await admin();
  const platform = {
    name: String(formData.get("platformName") || "StockPilot AI").slice(0, 80),
    supportEmail: String(formData.get("supportEmail") || "").slice(0, 200),
    defaultCurrency: String(formData.get("defaultCurrency") || "AED").slice(0, 3).toUpperCase(),
    defaultTimezone: String(formData.get("defaultTimezone") || "Asia/Dubai").slice(0, 60),
    trialDays: Number(formData.get("defaultTrialDays") || 14),
  };
  if (!platform.supportEmail.includes("@")) return { error: "Support email is invalid" };

  const templates = {
    lowStockSubject: String(formData.get("lowStockSubject") || "Low stock: {{product}}").slice(0, 140),
    expirySubject: String(formData.get("expirySubject") || "Expiry alert: {{product}}").slice(0, 140),
    reportSubject: String(formData.get("reportSubject") || "StockPilot AI report — {{date}}").slice(0, 140),
    footer: String(formData.get("footer") || "").slice(0, 400),
  };

  await setSetting("platform", platform);
  await setSetting("notification_templates", templates);
  await audit({ actorId: adminUser.id, actorEmail: adminUser.email, action: "admin.platform_settings_updated", metadata: platform });
  revalidatePath("/admin/settings");
  return { ok: true, message: "Platform settings saved." };
}

export async function runAutomationAction(formData: FormData): Promise<void> {
  const adminUser = await admin();
  const job = String(formData.get("job") || "");
  if (job === "all") {
    for (const name of SCHEDULED_JOBS) await runScheduledJob(name);
  } else if ((SCHEDULED_JOBS as string[]).includes(job)) {
    await runScheduledJob(job as JobName);
  }
  await audit({ actorId: adminUser.id, actorEmail: adminUser.email, action: "admin.automation_triggered", metadata: { job } });
  revalidatePath("/admin/automation");
}

export async function updateTicketStatusAction(formData: FormData): Promise<void> {
  const adminUser = await admin();
  const ticketId = String(formData.get("ticketId") || "");
  const status = String(formData.get("status") || "in_progress");
  if (!["open", "in_progress", "waiting_customer", "resolved", "closed"].includes(status)) return;
  await execute(`update support_tickets set status=$2, assigned_to=coalesce(assigned_to,$3), updated_at=now() where id=$1`, [
    ticketId,
    status,
    adminUser.id,
  ]);
  await audit({ actorId: adminUser.id, actorEmail: adminUser.email, action: "admin.ticket_status", entity: "support_ticket", entityId: ticketId, metadata: { status } });
  revalidatePath("/admin/support");
}

export async function adminReplyTicketAction(formData: FormData): Promise<void> {
  const adminUser = await admin();
  const ticketId = String(formData.get("ticketId") || "");
  const body = String(formData.get("body") || "").trim();
  if (!body) return;
  const ticket = await sqlOne<any>(`select id, business_id from support_tickets where id=$1`, [ticketId]);
  if (!ticket) return;
  await sql(`insert into support_messages (ticket_id, author_type, author_id, body) values ($1,'staff',$2,$3)`, [
    ticketId,
    adminUser.id,
    body.slice(0, 4000),
  ]);
  await execute(`update support_tickets set status='waiting_customer', updated_at=now() where id=$1`, [ticketId]);
  await audit({ actorId: adminUser.id, actorEmail: adminUser.email, action: "admin.ticket_reply", entity: "support_ticket", entityId: ticketId });
  revalidatePath("/admin/support");
  revalidatePath(`/support/${ticketId}`);
}
