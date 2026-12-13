"use server";

import { redirect } from "next/navigation";
import { getCurrentUser, createSession, listMemberships } from "@/lib/auth";
import { sql, sqlOne, execute } from "@/lib/db";
import { onboardingSchema } from "@/lib/validation";
import { slugify } from "@/lib/domain";
import { startTrial } from "@/lib/billing";
import { audit } from "@/lib/audit";
import { seedSampleInventory } from "@/lib/sample-data";

type Result = { error?: string };

function toArray(value: FormDataEntryValue | null): number[] {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isFinite(n));
}

export async function completeOnboardingAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const existing = await listMemberships(user.id);
  // An owner may add a second business from the sidebar switcher.
  const adding = formData.get("newBusiness") === "1";
  if (existing.length > 0 && !adding) redirect("/dashboard");

  const parsed = onboardingSchema.safeParse({
    businessName: formData.get("businessName"),
    category: formData.get("category"),
    country: formData.get("country") || "AE",
    timezone: formData.get("timezone"),
    currency: formData.get("currency"),
    contactPhone: formData.get("contactPhone") ?? "",
    address: formData.get("address") ?? "",
    expiryAlertDays: toArray(formData.get("expiryAlertDays")) .length ? toArray(formData.get("expiryAlertDays")) : [30, 14, 7, 3, 0],
    lowStockEmail: formData.get("lowStockEmail") === "on",
    expiryEmail: formData.get("expiryEmail") === "on",
    whatsappEnabled: formData.get("whatsappEnabled") === "on",
    whatsappNumber: formData.get("whatsappNumber") ?? "",
    planCode: formData.get("planCode") || "business",
    seedSampleData: formData.get("seedSampleData") === "on",
  });

  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the details" };
  const data = parsed.data;

  // The chosen plan decides whether WhatsApp may be switched on; a hand-made
  // request must not save the flag for a plan that does not include it.
  const chosenPlan = await sqlOne<{ whatsapp_enabled: boolean }>(
    `select whatsapp_enabled from plans where code=$1 and is_active=true`,
    [data.planCode],
  );
  const whatsappEnabled = data.whatsappEnabled && Boolean(chosenPlan?.whatsapp_enabled);

  const baseSlug = slugify(data.businessName);
  let slug = baseSlug;
  for (let attempt = 0; attempt < 20; attempt++) {
    const clash = await sqlOne<{ id: string }>(`select id from businesses where slug=$1`, [slug]);
    if (!clash) break;
    slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const business = await sqlOne<{ id: string }>(
    `insert into businesses (name, slug, category, country, timezone, currency, contact_email, contact_phone, address, onboarding_completed)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,true) returning id`,
    [
      data.businessName,
      slug,
      data.category,
      data.country.toUpperCase(),
      data.timezone,
      data.currency.toUpperCase(),
      user.email,
      data.contactPhone || null,
      data.address || null,
    ],
  );
  if (!business) return { error: "Could not create the business. Please try again." };

  await sql(
    `insert into business_members (business_id, user_id, role, status) values ($1,$2,'owner','active')`,
    [business.id, user.id],
  );

  await sql(
    `insert into notification_preferences (business_id, low_stock_email, expiry_email, report_email, whatsapp_enabled, whatsapp_number, expiry_alert_days)
     values ($1,$2,$3,true,$4,$5,$6)
     on conflict (business_id) do update set low_stock_email=$2, expiry_email=$3, whatsapp_enabled=$4, whatsapp_number=$5, expiry_alert_days=$6`,
    [
      business.id,
      data.lowStockEmail,
      data.expiryEmail,
      whatsappEnabled,
      whatsappEnabled ? data.whatsappNumber || null : null,
      `{${data.expiryAlertDays.join(",")}}`,
    ],
  );

  await startTrial(business.id, data.planCode);

  if (data.seedSampleData) {
    await seedSampleInventory(business.id, user.id);
  } else {
    const defaults = ["Produce", "Dairy", "Meat & Poultry", "Dry Goods", "Beverages"];
    for (const name of defaults) {
      await execute(`insert into product_categories (business_id, name) values ($1,$2) on conflict do nothing`, [business.id, name]);
    }
  }

  await createSession(user.id, business.id);
  await audit({
    businessId: business.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "business.created",
    entity: "business",
    entityId: business.id,
    metadata: { plan: data.planCode, sampleData: data.seedSampleData },
  });

  redirect("/dashboard?welcome=1");
}

export async function skipToDashboardAction(): Promise<void> {
  redirect("/dashboard");
}
