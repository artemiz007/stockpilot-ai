"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness, requireOwner } from "@/lib/auth";
import { execute } from "@/lib/db";
import { audit } from "@/lib/audit";
import { isAutomationKind, normalizeConfig, runAutomations, RULES } from "@/lib/automations";

type Result = { error?: string; ok?: boolean; message?: string };

export async function saveAutomationRuleAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireOwner();
  const kind = String(formData.get("kind") || "");
  const def = RULES.find((rule) => rule.kind === kind);
  if (!def || !isAutomationKind(kind)) return { error: "Unknown automation." };

  const raw: Record<string, number> = {};
  for (const field of def.fields) raw[field.key] = Number(formData.get(field.key));
  const config = normalizeConfig(def, raw);
  const enabled = formData.get("enabled") === "on";

  await execute(
    `insert into automation_rules (business_id, kind, enabled, config)
     values ($1,$2,$3,$4)
     on conflict (business_id, kind) do update set enabled=$3, config=$4, updated_at=now()`,
    [ctx.business.id, kind, enabled, JSON.stringify(config)],
  );
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "automation.rule_saved",
    entity: "automation_rule",
    entityId: kind,
    metadata: { enabled, config },
  });
  revalidatePath("/automations");
  return { ok: true, message: `${def.name} saved. It is now ${enabled ? "on" : "off"}.` };
}

export async function runAutomationsNowAction(): Promise<void> {
  const ctx = await requireOwner();
  if (ctx.entitlements.access !== "full") redirect("/automations?error=subscription");
  const run = await runAutomations(ctx.business.id, { manual: true });
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "automation.manual_run",
    entity: "automation",
    metadata: { actions: run.actions, results: run.results.map((r) => `${r.kind}:${r.status}`) },
  });
  revalidatePath("/automations");
  revalidatePath("/purchase-orders");
  revalidatePath("/low-stock");
  redirect(`/automations?ran=${run.actions}&rules=${run.results.length}`);
}

export async function resolveFindingAction(formData: FormData): Promise<void> {
  const ctx = await requireOwner();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "done");
  if (!["done", "dismissed"].includes(status)) return;
  await execute(
    `update automation_findings set status=$3, resolved_at=now()
     where id=$1 and business_id=$2 and status='open'`,
    [id, ctx.business.id, status],
  );
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: `automation.finding_${status}`,
    entity: "automation_finding",
    entityId: id,
  });
  revalidatePath("/automations");
}
