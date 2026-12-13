import "server-only";
import { sql, sqlOne, execute } from "@/lib/db";
import { formatMoney, formatNumber, round } from "@/lib/domain";
import {
  dashboardStats,
  lowStockProducts,
  openAlerts,
  reorderSuggestions,
  topWastage,
  usageRates,
} from "@/lib/queries";
import { expiryOverview } from "@/lib/inventory";
import { num } from "@/lib/inventory";
import { rateLimit } from "@/lib/audit";
import { aiConfigured, aiFetch } from "@/lib/ai-keys";

export { aiConfigured };

const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
const BASE_URL = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");

type ToolContext = { businessId: string; currency: string; timezone: string };

const TOOLS = [
  {
    type: "function",
    function: {
      name: "get_inventory_summary",
      description: "Totals for products, quantity, inventory value, low stock, expiry at risk, wastage and recent activity.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_low_stock",
      description: "Products at or below their minimum stock level, with current quantity and reorder suggestions.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_expiring",
      description: "Batches expiring within a number of days (default 7), or already expired.",
      parameters: {
        type: "object",
        properties: {
          within_days: { type: "number", description: "Window in days, e.g. 7 or 30" },
          expired_only: { type: "boolean", description: "Only batches already past expiry" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_alerts",
      description: "Open stock alerts (low stock, expiring, expired) with severity and message.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "search_products",
      description: "Find products by name, SKU or barcode and return their stock, batches and expiry.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_wastage",
      description: "Damaged and expired stock totals by product over the last N days (default 30).",
      parameters: {
        type: "object",
        properties: { days: { type: "number" } },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_recent_movements",
      description: "Recent stock transactions, newest first.",
      parameters: {
        type: "object",
        properties: { limit: { type: "number" }, type: { type: "string" } },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_reorder_suggestions",
      description: "Suggested purchase quantities based on stock, minimums, usage history and supplier lead time.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_stock_value",
      description: "Inventory valuation grouped by category.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
];

async function runTool(name: string, args: any, ctx: ToolContext): Promise<unknown> {
  switch (name) {
    case "get_inventory_summary": {
      const stats = await dashboardStats(ctx.businessId);
      return {
        currency: ctx.currency,
        products: stats.products,
        total_quantity: stats.totalQuantity,
        inventory_value: stats.stockValue,
        low_stock_products: stats.lowStock,
        expired_quantity: stats.expiredQty,
        expiring_7_days_quantity: stats.expiring7Qty,
        expiring_30_days_quantity: stats.expiring30Qty,
        wastage_value_30_days: stats.wasteValue30,
        transactions_30_days: stats.transactions30,
      };
    }
    case "list_low_stock": {
      const items = await lowStockProducts(ctx.businessId);
      return items.slice(0, 40).map((p) => ({
        product: p.name,
        sku: p.sku,
        quantity: p.currentQuantity,
        unit: p.unit,
        minimum: p.minStock,
        supplier: p.supplierName,
        lead_time_days: p.leadTimeDays,
      }));
    }
    case "list_expiring": {
      const within = Number(args?.within_days ?? 7);
      const rows = await sql<any>(
        `select p.name, p.sku, p.unit, b.batch_number, b.quantity, b.expiry_date, (b.expiry_date - current_date) as days_remaining
         from inventory_batches b join products p on p.id=b.product_id
         where b.business_id=$1 and b.quantity > 0 and b.expiry_date is not null and p.deleted_at is null
           and b.expiry_date <= current_date + ($2 || ' days')::interval
         order by b.expiry_date asc limit 100`,
        [ctx.businessId, String(within)],
      );
      const filtered = args?.expired_only ? rows.filter((r) => Number(r.days_remaining) < 0) : rows;
      return filtered.map((r) => ({
        product: r.name,
        sku: r.sku,
        batch: r.batch_number,
        quantity: num(r.quantity),
        unit: r.unit,
        expiry_date: String(r.expiry_date).slice(0, 10),
        days_remaining: Number(r.days_remaining),
      }));
    }
    case "list_alerts": {
      const items = await openAlerts(ctx.businessId);
      return items.slice(0, 40).map((a) => ({ type: a.type, severity: a.severity, message: a.message }));
    }
    case "search_products": {
      const q = `%${String(args?.query ?? "").toLowerCase()}%`;
      const rows = await sql<any>(
        `select p.name, p.sku, p.barcode, p.unit, p.current_quantity, p.min_stock, p.purchase_price, p.selling_price,
                p.track_expiry, (select min(b.expiry_date) from inventory_batches b where b.product_id=p.id and b.quantity>0) as nearest_expiry
         from products p where p.business_id=$1 and p.deleted_at is null
           and (lower(p.name) like $2 or lower(p.sku) like $2 or lower(coalesce(p.barcode,'')) like $2)
         limit 25`,
        [ctx.businessId, q],
      );
      return rows.map((r) => ({
        product: r.name,
        sku: r.sku,
        barcode: r.barcode,
        quantity: num(r.current_quantity),
        unit: r.unit,
        minimum: num(r.min_stock),
        purchase_price: num(r.purchase_price),
        selling_price: num(r.selling_price),
        nearest_expiry: r.nearest_expiry ? String(r.nearest_expiry).slice(0, 10) : null,
      }));
    }
    case "get_wastage": {
      const days = Number(args?.days ?? 30);
      const rows = await sql<any>(
        `select p.name, p.unit, coalesce(abs(sum(t.quantity)),0)::text as qty,
                coalesce(sum(abs(t.quantity)*t.unit_cost),0)::text as value
         from stock_transactions t join products p on p.id=t.product_id
         where t.business_id=$1 and t.type in ('damaged','expired')
           and t.created_at >= now() - ($2 || ' days')::interval
         group by p.name, p.unit order by value desc limit 25`,
        [ctx.businessId, String(days)],
      );
      return rows.map((r) => ({ product: r.name, quantity: round(num(r.qty), 2), unit: r.unit, value: round(num(r.value), 2) }));
    }
    case "get_recent_movements": {
      const limit = Math.min(Number(args?.limit ?? 15), 50);
      const params: any[] = [ctx.businessId];
      let filter = "";
      if (args?.type) {
        params.push(String(args.type));
        filter = ` and t.type = $${params.length}`;
      }
      params.push(limit);
      const rows = await sql<any>(
        `select t.type, t.quantity, t.reference, t.created_at, p.name, p.unit, u.full_name as user_name
         from stock_transactions t join products p on p.id=t.product_id left join users u on u.id=t.user_id
         where t.business_id=$1${filter} order by t.created_at desc limit $${params.length}`,
        params,
      );
      return rows.map((r) => ({
        type: r.type,
        product: r.name,
        quantity: num(r.quantity),
        unit: r.unit,
        reference: r.reference,
        by: r.user_name || "system",
        at: new Date(r.created_at).toISOString(),
      }));
    }
    case "get_reorder_suggestions": {
      const suggestions = await reorderSuggestions(ctx.businessId);
      return suggestions.slice(0, 25).map((s) => ({
        product: s.productName,
        current: s.currentQuantity,
        minimum: s.minStock,
        target: s.targetStock,
        suggested_quantity: s.suggestedQuantity,
        basis: s.basis,
        days_of_cover: s.daysOfCover,
        estimated_cost: s.estimatedCost,
      }));
    }
    case "get_stock_value": {
      const rows = await sql<any>(
        `select coalesce(c.name,'Uncategorised') as category,
                coalesce(sum(p.current_quantity * p.purchase_price),0)::text as value,
                count(p.id)::int as products
         from products p left join product_categories c on c.id=p.category_id
         where p.business_id=$1 and p.deleted_at is null group by 1 order by value desc`,
        [ctx.businessId],
      );
      return {
        currency: ctx.currency,
        categories: rows.map((r) => ({ category: r.category, value: round(num(r.value), 2), products: Number(r.products) })),
        total: round(rows.reduce((s, r) => s + num(r.value), 0), 2),
      };
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}

export type AssistantResult = {
  answer: string;
  toolsUsed: string[];
  configured: boolean;
  blocked?: string;
};

/**
 * Answer a question using only the business's own data through read-only tools.
 * Every call is logged in ai_usage_logs and rate limited per business.
 */
export async function askAssistant(input: {
  businessId: string;
  userId: string;
  question: string;
  currency?: string;
  timezone?: string;
  history?: { role: "user" | "assistant"; content: string }[];
}): Promise<AssistantResult> {
  const ctx: ToolContext = {
    businessId: input.businessId,
    currency: input.currency || "AED",
    timezone: input.timezone || "Asia/Dubai",
  };

  const limit = await rateLimit(`ai:${input.businessId}`, 60, 3600);
  if (!limit.ok) {
    await logUsage(input, "blocked", 0, 0, [], "Hourly AI limit reached", 0, 0);
    return { answer: "You have reached the hourly limit for the AI assistant (60 questions). Please try again later.", toolsUsed: [], configured: aiConfigured(), blocked: "rate_limit" };
  }

  if (!aiConfigured()) {
    return {
      answer:
        "The AI assistant is not configured yet. Add OPENAI_API_KEY to your environment (server-side only) and restart the app. No-cost option: use any OpenAI-compatible free tier (Groq, Gemini) by also setting OPENAI_BASE_URL and OPENAI_MODEL. Your inventory data is ready and the assistant will use it as soon as the key is present.",
      toolsUsed: [],
      configured: false,
      blocked: "not_configured",
    };
  }

  const started = Date.now();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: ctx.timezone, dateStyle: "full" }).format(new Date());
  const messages: any[] = [
    {
      role: "system",
      content: `You are StockPilot AI, the inventory assistant for a business in ${ctx.timezone}. Today is ${today}. Currency: ${ctx.currency}.
Rules:
1. Only state numbers that come from tool results. Never estimate or invent stock figures. If a tool returns no rows, say there is no such data.
2. You can read data only. You cannot change stock, prices, or create orders. If the user asks for such an action, explain the exact screen and steps, and ask them to confirm.
3. Be concise and practical. Start with one short sentence that answers the question. List several items as a dash list with one item per line and no blank lines between them: "- Name: quantity unit (minimum N)". Keep money as the app formats it (for example AED 1,234.00). Plain text only: no Markdown symbols such as **, #, tables or code blocks. Include product names and quantities.
4. Clearly mark any estimate (e.g. reorder suggestions) as a recommendation, not a recorded fact.
5. If the question is unrelated to inventory, say you only answer inventory questions.`,
    },
    ...(input.history ?? []).slice(-6).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: input.question },
  ];

  const toolsUsed: string[] = [];
  let tokensIn = 0;
  let tokensOut = 0;
  let answer = "";

  try {
    for (let step = 0; step < 5; step++) {
      const res = await aiFetch(`${BASE_URL}/chat/completions`, {
        model: MODEL,
        messages,
        tools: TOOLS,
        tool_choice: "auto",
        temperature: 0.2,
        max_tokens: 900,
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`OpenAI ${res.status}: ${body.slice(0, 300)}`);
      }
      const data: any = await res.json();
      tokensIn += data.usage?.prompt_tokens ?? 0;
      tokensOut += data.usage?.completion_tokens ?? 0;
      const message = data.choices?.[0]?.message;
      if (!message) throw new Error("Empty response from model");
      messages.push(message);

      const calls = message.tool_calls ?? [];
      if (calls.length === 0) {
        answer = message.content ?? "";
        break;
      }
      for (const call of calls) {
        const name = call.function?.name;
        let args: any = {};
        try {
          args = JSON.parse(call.function?.arguments || "{}");
        } catch {
          args = {};
        }
        toolsUsed.push(name);
        const result = await runTool(name, args, ctx);
        messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
      }
    }
    if (!answer) answer = "I could not produce an answer from your inventory data. Try asking about low stock, expiry or stock value.";
  } catch (error: any) {
    const msg = String(error?.message ?? error);
    await logUsage(input, "error", tokensIn, tokensOut, toolsUsed, msg, Date.now() - started, messages.length);
    return { answer: `The AI assistant is temporarily unavailable: ${msg}. Your data was not modified.`, toolsUsed, configured: true };
  }

  await logUsage(input, "ok", tokensIn, tokensOut, toolsUsed, null, Date.now() - started, messages.length);
  void formatMoney;
  void formatNumber;
  return { answer, toolsUsed, configured: true };
}

async function logUsage(
  input: { businessId: string; userId: string; question: string },
  status: "ok" | "error" | "blocked",
  tokensIn: number,
  tokensOut: number,
  toolsUsed: string[],
  error: string | null,
  durationMs: number,
  _messageCount: number,
): Promise<void> {
  try {
    await execute(
      `insert into ai_usage_logs (business_id, user_id, prompt, response_summary, tools_used, tokens_in, tokens_out, model, status, error, duration_ms)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        input.businessId,
        input.userId,
        input.question.slice(0, 2000),
        toolsUsed.join(",").slice(0, 500),
        JSON.stringify(toolsUsed),
        tokensIn,
        tokensOut,
        MODEL,
        status,
        error,
        durationMs,
      ],
    );
  } catch (e) {
    console.error("ai usage log failed", e);
  }
}

export async function aiUsageThisMonth(businessId: string) {
  const row = await sqlOne<any>(
    `select count(*)::int as calls, coalesce(sum(tokens_in+tokens_out),0)::int as tokens
     from ai_usage_logs where business_id=$1 and created_at >= date_trunc('month', now())`,
    [businessId],
  );
  return { calls: Number(row?.calls ?? 0), tokens: Number(row?.tokens ?? 0) };
}

export async function aiSuggestReorderNote(businessId: string): Promise<{ suggestions: number; atRisk: number }> {
  const [suggestions, usage] = await Promise.all([reorderSuggestions(businessId), usageRates(businessId)]);
  const expiry = await expiryOverview(businessId);
  void usage;
  return { suggestions: suggestions.length, atRisk: expiry.expired.length + expiry.d3.length + expiry.d7.length };
}

export { topWastage };
