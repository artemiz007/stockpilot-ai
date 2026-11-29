"use server";

import { requireBusiness } from "@/lib/auth";
import { askAssistant } from "@/lib/ai";

export async function askAiAction(
  _prev: { answer?: string; error?: string; toolsUsed?: string[] } | null,
  formData: FormData,
): Promise<{ answer?: string; error?: string; toolsUsed?: string[] }> {
  const ctx = await requireBusiness();
  const question = String(formData.get("question") || "").trim();
  if (question.length < 3) return { error: "Ask a question about your inventory." };
  if (question.length > 1000) return { error: "Please keep questions under 1000 characters." };

  if (ctx.entitlements.access !== "full") {
    return { error: "The AI assistant requires an active subscription. Open Billing to choose a plan." };
  }
  if (!ctx.entitlements.aiEnabled) {
    return {
      error: `The AI assistant is included in the Business and Professional plans. You are on ${ctx.entitlements.planName} — upgrade in Billing to enable it.`,
    };
  }

  const history = String(formData.get("history") || "")
    .slice(0, 4000)
    .trim();

  let parsedHistory: { role: "user" | "assistant"; content: string }[] = [];
  if (history) {
    try {
      const raw = JSON.parse(history);
      if (Array.isArray(raw)) {
        parsedHistory = raw
          .filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          .slice(-6)
          .map((m: any) => ({ role: m.role, content: m.content.slice(0, 1500) }));
      }
    } catch {
      parsedHistory = [];
    }
  }

  const result = await askAssistant({
    businessId: ctx.business.id,
    userId: ctx.user.id,
    question,
    currency: ctx.business.currency,
    timezone: ctx.business.timezone,
    history: parsedHistory,
  });

  return { answer: result.answer, toolsUsed: result.toolsUsed };
}
