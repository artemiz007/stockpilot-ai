"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth";
import { sql, sqlOne, execute, transaction } from "@/lib/db";
import { audit, setSetting } from "@/lib/audit";
import { generateToken, hashPassword, passwordProblem } from "@/lib/password";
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
  revalidatePath("/");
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
    defaultCurrency: String(formData.get("defaultCurrency") || "USD").slice(0, 3).toUpperCase(),
    defaultTimezone: String(formData.get("defaultTimezone") || "UTC").slice(0, 60),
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

/* ------------------------------------------------------- user management */

/** Is this the only active super admin? Removing them would lock the console. */
async function isLastSuperAdmin(userId: string): Promise<boolean> {
  const row = await sqlOne<{ count: number }>(
    `select count(*)::int as count from users where is_super_admin = true and suspended_at is null and id <> $1`,
    [userId],
  );
  return Number(row?.count ?? 0) === 0;
}

async function findUser(userId: string) {
  return sqlOne<{ id: string; email: string; is_super_admin: boolean; suspended_at: string | null }>(
    `select id, email, is_super_admin, suspended_at from users where id = $1`,
    [userId],
  );
}

function tempPassword(): string {
  return `Sp-${generateToken(6)}!`;
}

export async function createSuperAdminAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const adminUser = await admin();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const fullName = String(formData.get("fullName") || "").trim().slice(0, 80) || "Platform Admin";
  const suppliedPassword = String(formData.get("password") || "");

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address." };
  if (suppliedPassword) {
    const problem = passwordProblem(suppliedPassword);
    if (problem) return { error: problem };
  }

  const existing = await sqlOne<{ id: string }>(`select id from users where lower(email) = lower($1)`, [email]);
  if (existing) return { error: "That email already has an account. Use 'Make super admin' next to it instead." };

  const password = suppliedPassword || tempPassword();
  await execute(
    `insert into users (email, password_hash, full_name, is_super_admin, email_verified_at)
     values ($1,$2,$3,true,now())`,
    [email, hashPassword(password), fullName],
  );
  await audit({
    actorId: adminUser.id,
    actorEmail: adminUser.email,
    action: "admin.user_created",
    entity: "user",
    metadata: { email, superAdmin: true },
  });
  revalidatePath("/admin/users");
  return {
    ok: true,
    message: `Super admin created for ${email}.`,
    saved: suppliedPassword ? { password: null } : { password },
  };
}

export async function resetUserPasswordAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const adminUser = await admin();
  const userId = String(formData.get("userId") || "");
  const user = await findUser(userId);
  if (!user) return { error: "That user no longer exists." };
  if (user.id === adminUser.id) return { error: "Change your own password in Profile instead." };

  const password = tempPassword();
  await execute(
    `update users set password_hash=$2, reset_token=null, reset_expires_at=null, updated_at=now() where id=$1`,
    [user.id, hashPassword(password)],
  );
  // Old sessions had the previous password: sign them out everywhere.
  await execute(`delete from sessions where user_id=$1`, [user.id]);
  await audit({
    actorId: adminUser.id,
    actorEmail: adminUser.email,
    action: "admin.user_password_reset",
    entity: "user",
    entityId: user.id,
    metadata: { email: user.email },
  });
  revalidatePath("/admin/users");
  return { ok: true, saved: { password } };
}

export async function setUserSuspendedAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const adminUser = await admin();
  const userId = String(formData.get("userId") || "");
  const suspend = String(formData.get("suspended") || "") === "1";
  const user = await findUser(userId);
  if (!user) return { error: "That user no longer exists." };
  if (user.id === adminUser.id) return { error: "You cannot suspend your own account." };
  if (suspend && user.is_super_admin && (await isLastSuperAdmin(user.id))) {
    return { error: "This is the last active super admin. Make another admin first." };
  }

  await execute(
    `update users set suspended_at = case when $2::boolean then now() else null end, updated_at=now() where id=$1`,
    [user.id, suspend],
  );
  if (suspend) await execute(`delete from sessions where user_id=$1`, [user.id]);
  await audit({
    actorId: adminUser.id,
    actorEmail: adminUser.email,
    action: suspend ? "admin.user_suspended" : "admin.user_reactivated",
    entity: "user",
    entityId: user.id,
    metadata: { email: user.email },
  });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function setUserSuperAdminAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const adminUser = await admin();
  const userId = String(formData.get("userId") || "");
  const grant = String(formData.get("granted") || "") === "1";
  const user = await findUser(userId);
  if (!user) return { error: "That user no longer exists." };
  if (user.id === adminUser.id) return { error: "You cannot change your own admin access here." };
  if (!grant && user.is_super_admin && (await isLastSuperAdmin(user.id))) {
    return { error: "This is the last super admin. Grant another admin first." };
  }

  await execute(`update users set is_super_admin=$2::boolean, updated_at=now() where id=$1`, [user.id, grant]);
  await audit({
    actorId: adminUser.id,
    actorEmail: adminUser.email,
    action: grant ? "admin.user_admin_granted" : "admin.user_admin_revoked",
    entity: "user",
    entityId: user.id,
    metadata: { email: user.email },
  });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function deleteUserAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const adminUser = await admin();
  const userId = String(formData.get("userId") || "");
  const confirm = String(formData.get("confirm") || "").trim().toLowerCase();
  const user = await findUser(userId);
  if (!user) return { error: "That user no longer exists." };
  if (user.id === adminUser.id) return { error: "You cannot delete your own account." };
  if (confirm !== user.email.toLowerCase()) return { error: `That email does not match. Type ${user.email} to confirm.` };
  if (user.is_super_admin && (await isLastSuperAdmin(user.id))) {
    return { error: "This is the last super admin. Grant another admin first." };
  }

  let closed = 0;
  await transaction(async (tx) => {
    // A workspace with no other owner would be unreachable after this delete.
    const owned = await tx.query<{ id: string }>(
      `update businesses b set deleted_at = now(), status = 'closed', updated_at = now()
       where b.deleted_at is null
         and exists (select 1 from business_members m where m.business_id = b.id and m.user_id = $1 and m.role = 'owner')
         and not exists (
           select 1 from business_members m2
           where m2.business_id = b.id and m2.user_id <> $1 and m2.role = 'owner' and m2.status = 'active'
         )
       returning b.id`,
      [userId],
    );
    closed = owned.rowCount;

    // References without a cascade or set-null rule would block the delete.
    await tx.query(`update support_tickets set assigned_to = null where assigned_to = $1`, [userId]);
    await tx.query(`update support_messages set author_id = null where author_id = $1`, [userId]);
    await tx.query(`update business_members set invited_by = null where invited_by = $1`, [userId]);
    await tx.query(`delete from users where id = $1`, [userId]);
  });

  await audit({
    actorId: adminUser.id,
    actorEmail: adminUser.email,
    action: "admin.user_deleted",
    entity: "user",
    entityId: user.id,
    metadata: { email: user.email, closedWorkspaces: closed },
  });
  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return { ok: true };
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
