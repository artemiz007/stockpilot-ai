"use server";

import { revalidatePath } from "next/cache";
import { getBusinessContext } from "@/lib/auth";
import { isDevTester } from "@/lib/dev-access";
import { activateTestPlan } from "@/lib/dev-testing";

export type DevPlanResult = { ok?: boolean; error?: string };

/**
 * Switch this workspace to another paid tier for developer testing.
 * Server-side guarded: no tester account, no change.
 */
export async function switchTestPlanAction(formData: FormData): Promise<DevPlanResult> {
  const ctx = await getBusinessContext();
  if (!ctx) return { error: "Sign in first." };
  if (!isDevTester(ctx.user)) return { error: "Not available." };
  if (ctx.membership.role !== "owner") return { error: "Only the workspace owner can switch tiers." };

  const planCode = String(formData.get("plan") || "").trim();
  if (!planCode) return { error: "Choose a tier." };

  try {
    await activateTestPlan(ctx.business.id, planCode);
  } catch {
    return { error: "Could not switch the tier. Try again." };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
