"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sqlOne, execute } from "@/lib/db";
import { audit, rateLimit } from "@/lib/audit";
import { requireSuperAdmin } from "@/lib/auth";
import { sendTransactionalEmail } from "@/lib/mailer";
import { CUSTOM_FEATURES, TERMS, buildQuote } from "@/lib/quote";

type Result = { error?: string; ok?: boolean; monthly?: number; total?: number; perMonth?: number; months?: number };

const requestSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().email("Enter a valid email").max(200),
  business: z.string().trim().max(120).optional().or(z.literal("")),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
});

export async function requestCustomPlanAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const parsed = requestSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    business: formData.get("business") ?? "",
    message: formData.get("message") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };

  const limit = await rateLimit(`quote:${parsed.data.email.toLowerCase()}`, 3, 3600);
  if (!limit.ok) return { error: "You already sent a few quotes. We will reply to your first one." };

  const features = String(formData.get("features") || "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) => CUSTOM_FEATURES.some((feature) => feature.id === value));

  const quote = buildQuote({
    products: Number(formData.get("products")),
    seats: Number(formData.get("seats")),
    months: Number(formData.get("months")),
    features,
  });

  const saved = await sqlOne<{ id: string }>(
    `insert into plan_quotes (contact_name, email, business_name, products, seats, months, features, monthly, total, message)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
    [
      parsed.data.name,
      parsed.data.email.toLowerCase(),
      parsed.data.business || null,
      quote.products,
      quote.seats,
      quote.months,
      JSON.stringify(quote.features),
      quote.monthly,
      quote.total,
      parsed.data.message || null,
    ],
  );

  await audit({
    action: "public.quote_requested",
    entity: "plan_quote",
    entityId: saved?.id ?? null,
    actorEmail: parsed.data.email,
    metadata: { products: quote.products, seats: quote.seats, months: quote.months, features: quote.features, total: quote.total },
  });

  const inbox = (process.env.PLATFORM_EMAIL || "billing@stockpilotai.trade").trim();
  const term = TERMS.find((item) => item.months === quote.months)?.label ?? `${quote.months} months`;
  const delivered = await sendTransactionalEmail({
    to: inbox,
    replyTo: parsed.data.email,
    subject: `Custom plan request — ${parsed.data.business || parsed.data.name}`,
    body: [
      "A custom plan was requested from the pricing or landing page.",
      "",
      `Name:     ${parsed.data.name}`,
      `Email:    ${parsed.data.email}`,
      `Business: ${parsed.data.business || "not given"}`,
      `Quote:    ${saved?.id ?? "not saved"}`,
      "",
      `Products: ${quote.products}`,
      `Seats:    ${quote.seats}`,
      `Term:     ${term}`,
      `Features: ${quote.features.length ? quote.features.join(", ") : "none"}`,
      `Monthly:  $${quote.monthly.toFixed(2)}`,
      `Total:    $${quote.total.toFixed(2)} (${quote.discountPercent}% term discount)`,
      "",
      "Message:",
      parsed.data.message || "(none)",
    ].join("\n"),
  });
  if (!delivered) console.error(`[quote] email not sent for quote ${saved?.id ?? "unknown"}`);

  return { ok: true, monthly: quote.monthly, total: quote.total, perMonth: quote.perMonth, months: quote.months };
}

export async function updateQuoteStatusAction(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!id || !["new", "contacted", "closed"].includes(status)) return;
  await execute(`update plan_quotes set status=$2 where id=$1`, [id, status]);
  revalidatePath("/admin/quotes");
}
