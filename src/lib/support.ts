import "server-only";
import { sql, sqlOne } from "@/lib/db";
import { formatMoney } from "@/lib/domain";

const ESCALATION_TERMS = [
  "refund", "charge", "charged", "invoice", "billing dispute", "double payment", "fraud",
  "hacked", "security", "password stolen", "unauthorized", "breach", "delete my account", "gdpr",
];

export type SupportAnswer = {
  answer: string;
  sources: { question: string; slug: string }[];
  escalate: boolean;
  reason?: string;
  suggestedPriority: "low" | "normal" | "high" | "urgent";
};

/** FAQ-grounded support assistant. Uses the model when configured, keyword retrieval otherwise. */
export async function answerSupportQuestion(input: {
  businessId: string;
  question: string;
  planName: string;
}): Promise<SupportAnswer> {
  const q = input.question.toLowerCase();
  const faqs = await sql<any>(`select slug, question, answer, category from faq_articles where is_public = true order by sort_order asc`);

  const escalateTerm = ESCALATION_TERMS.find((term) => q.includes(term));
  const scored = faqs
    .map((faq) => {
      const words = `${faq.question} ${faq.answer} ${faq.category}`.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
      const score = words.reduce((sum, word) => sum + (q.includes(word) ? 1 : 0), 0);
      return { faq, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const context = scored.map((row) => `Q: ${row.faq.question}\nA: ${row.faq.answer}`).join("\n\n");

  if (escalateTerm) {
    return {
      answer:
        "This looks like a billing or account-security matter, so I have escalated it to a human specialist rather than guessing. Create a ticket below and the team will respond within one business day. If your account may be compromised, change your password from Settings immediately.",
      sources: scored.map((row) => ({ question: row.faq.question, slug: row.faq.slug })),
      escalate: true,
      reason: `Matched escalation term: “${escalateTerm}”`,
      suggestedPriority: "high",
    };
  }

  if (!process.env.OPENAI_API_KEY) {
    if (!scored.length) {
      return {
        answer:
          "I could not match that to a known answer, and the AI assistant is not configured on this server. Create a ticket below and a human will pick it up.",
        sources: [],
        escalate: true,
        reason: "No FAQ match and no model configured",
        suggestedPriority: "normal",
      };
    }
    return {
      answer: `${scored[0].faq.answer}\n\nIf that does not resolve it, create a ticket and we will follow up.`,
      sources: scored.map((row) => ({ question: row.faq.question, slug: row.faq.slug })),
      escalate: false,
      suggestedPriority: "normal",
    };
  }

  try {
    const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 400,
        messages: [
          {
            role: "system",
            content: `You are StockPilot AI's customer support assistant. Answer only from the knowledge base below. If the answer is not covered, say so and recommend creating a ticket. Never invent policies, prices, refunds or timings. The customer is on the ${input.planName} plan (prices: Starter US$15/month, Business US$29, Professional US$59). Keep answers under 120 words.\n\nKnowledge base:\n${context || "(no matching articles)"}`,
          },
          { role: "user", content: input.question },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}`);
    const data: any = await res.json();
    const answer = data.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error("empty answer");
    const unresolved = /create a ticket|not covered|contact support/i.test(answer);
    return {
      answer,
      sources: scored.map((row) => ({ question: row.faq.question, slug: row.faq.slug })),
      escalate: unresolved,
      reason: unresolved ? "Model could not resolve from knowledge base" : undefined,
      suggestedPriority: unresolved ? "normal" : "low",
    };
  } catch (error) {
    return {
      answer:
        scored.length > 0
          ? `${scored[0].faq.answer}\n\n(The support assistant is temporarily unavailable, so this answer comes straight from the knowledge base.)`
          : "The support assistant is temporarily unavailable. Please create a ticket below.",
      sources: scored.map((row) => ({ question: row.faq.question, slug: row.faq.slug })),
      escalate: scored.length === 0,
      reason: "Model request failed",
      suggestedPriority: "normal",
    };
  }
}

export async function ticketWithMessages(businessId: string, ticketId: string) {
  const ticket = await sqlOne<any>(
    `select t.*, u.email as created_by_email from support_tickets t left join users u on u.id=t.created_by
     where t.id=$1 and t.business_id=$2`,
    [ticketId, businessId],
  );
  if (!ticket) return null;
  const messages = await sql<any>(
    `select id, author_type, body, created_at from support_messages where ticket_id=$1 order by created_at asc`,
    [ticketId],
  );
  return { ticket, messages };
}

export function planPricingLine(monthly: number, currency: string) {
  return formatMoney(monthly, currency);
}
