"use server";

import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { generateReport, type ReportType } from "@/lib/reports";
import { rateLimit } from "@/lib/audit";

export async function generateReportAction(formData: FormData): Promise<void> {
  const ctx = await requireBusiness();
  if (ctx.entitlements.access !== "full") return;
  const type = String(formData.get("type") || "daily") as ReportType;
  const deliver = String(formData.get("deliver") || "") === "1";
  const limit = await rateLimit(`report:${ctx.business.id}`, 20, 3600);
  if (!limit.ok) return;
  await generateReport(ctx.business.id, ["daily", "weekly", "monthly"].includes(type) ? type : "monthly", {
    deliver,
    createdBy: ctx.user.id,
  });
  revalidatePath("/reports");
}
