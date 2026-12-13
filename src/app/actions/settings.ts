"use server";

import { revalidatePath } from "next/cache";
import { requireBusiness, requireOwner } from "@/lib/auth";
import { sql, sqlOne, execute } from "@/lib/db";
import { settingsSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

type Result = { error?: string; ok?: boolean; message?: string };

export async function updateSettingsAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireOwner();

  const days = String(formData.get("expiryAlertDays") || "")
    .split(",")
    .map((d) => Number(d.trim()))
    .filter((d) => Number.isFinite(d) && d >= 0 && d <= 365);

  const parsed = settingsSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category"),
    contactEmail: formData.get("contactEmail") ?? "",
    contactPhone: formData.get("contactPhone") ?? "",
    address: formData.get("address") ?? "",
    timezone: formData.get("timezone"),
    currency: formData.get("currency"),
    taxNumber: formData.get("taxNumber") ?? "",
    expiryAlertDays: days.length ? days : [30, 14, 7, 3, 0],
    lowStockEmail: formData.get("lowStockEmail") === "on",
    expiryEmail: formData.get("expiryEmail") === "on",
    reportEmail: formData.get("reportEmail") === "on",
    whatsappEnabled: formData.get("whatsappEnabled") === "on",
    whatsappNumber: formData.get("whatsappNumber") ?? "",
    dailySummary: formData.get("dailySummary") === "on",
    weeklyReport: formData.get("weeklyReport") === "on",
    monthlyReport: formData.get("monthlyReport") === "on",
    reportTime: formData.get("reportTime") || "08:00",
  });

  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  const data = parsed.data;

  if (data.whatsappEnabled && !ctx.entitlements.whatsappEnabled) {
    return { error: `Your ${ctx.entitlements.planName} plan does not include WhatsApp. Upgrade to enable it.` };
  }

  await execute(
    `update businesses set name=$2, category=$3, contact_email=$4, contact_phone=$5, address=$6, timezone=$7, currency=$8,
       tax_number=$9, updated_at=now()
     where id=$1`,
    [ctx.business.id, data.name, data.category, data.contactEmail || null, data.contactPhone || null, data.address || null, data.timezone, data.currency.toUpperCase(), data.taxNumber || null],
  );

  await sql(
    `insert into notification_preferences (business_id, low_stock_email, expiry_email, report_email, whatsapp_enabled, whatsapp_number,
        expiry_alert_days, daily_summary, weekly_report, monthly_report, report_time)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     on conflict (business_id) do update set
       low_stock_email=$2, expiry_email=$3, report_email=$4, whatsapp_enabled=$5, whatsapp_number=$6,
       expiry_alert_days=$7, daily_summary=$8, weekly_report=$9, monthly_report=$10, report_time=$11, updated_at=now()`,
    [
      ctx.business.id,
      data.lowStockEmail,
      data.expiryEmail,
      data.reportEmail,
      data.whatsappEnabled,
      data.whatsappNumber || null,
      `{${data.expiryAlertDays.join(",")}}`,
      data.dailySummary,
      data.weeklyReport,
      data.monthlyReport,
      data.reportTime,
    ],
  );

  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "settings.updated",
    metadata: { timezone: data.timezone, expiryAlertDays: data.expiryAlertDays, whatsapp: data.whatsappEnabled },
  });
  revalidatePath("/settings");
  revalidatePath("/expiry");
  return { ok: true, message: "Settings saved. Scheduled alerts use the new configuration on their next run." };
}

export async function sendTestNotificationAction(): Promise<Result> {
  const ctx = await requireOwner();
  const results: string[] = [];
  const inApp = await notify({
    businessId: ctx.business.id,
    userId: ctx.user.id,
    channel: "in_app",
    category: "system",
    title: "Test notification",
    body: `This is a test notification from StockPilot AI for ${ctx.business.name}.`,
  });
  results.push(`in-app ${inApp.ok ? "ok" : "failed"}`);

  const email = await notify({
    businessId: ctx.business.id,
    userId: ctx.user.id,
    channel: "email",
    category: "system",
    title: "StockPilot AI test email",
    body: "If you received this, email delivery is working.",
  });
  results.push(email.ok ? "email sent" : `email failed (${email.error})`);

  const prefs = await sqlOne<{ whatsapp_enabled: boolean }>(
    `select whatsapp_enabled from notification_preferences where business_id=$1`,
    [ctx.business.id],
  );
  if (!prefs?.whatsapp_enabled) {
    results.push("WhatsApp skipped (not enabled in settings)");
  } else {
    const whatsapp = await notify({
      businessId: ctx.business.id,
      userId: ctx.user.id,
      channel: "whatsapp",
      category: "system",
      title: "StockPilot AI test message",
      body: "If you received this, WhatsApp delivery is working.",
    });
    results.push(whatsapp.ok ? "WhatsApp sent" : `WhatsApp failed (${whatsapp.error})`);
  }

  return {
    ok: true,
    message: `Test results — ${results.join(" · ")}.`,
  };
}
