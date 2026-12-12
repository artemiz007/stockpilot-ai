import Link from "next/link";
import { Sparkles } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { aiConfigured, aiUsageThisMonth } from "@/lib/ai";
import { PageHeader } from "@/components/page-header";
import { AssistantChat } from "@/components/assistant/chat";
import { Banner } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata = { title: "AI assistant" };
export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const ctx = await requireBusiness();
  const usage = await aiUsageThisMonth(ctx.business.id);
  const enabled = ctx.entitlements.aiEnabled && ctx.entitlements.access === "full";
  const configured = aiConfigured();

  return (
    <div>
      <PageHeader
        title="AI inventory assistant"
        description="Ask questions in plain language. Answers are generated from your own records through read-only, business-scoped tools."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={enabled ? "success" : "warning"}>{ctx.entitlements.planName}</Badge>
            <Badge tone="muted">{usage.calls} {usage.calls === 1 ? "question" : "questions"} this month</Badge>
          </div>
        }
      />

      {!enabled ? (
        <Banner tone="warning" className="mb-4">
          The assistant is included in Business and Professional plans.{" "}
          <Link href="/billing" className="underline">Compare plans</Link> — all your data stays in place when you upgrade.
          <span className="mt-2 block">{" "}
            <Button asChild size="sm" variant="outline"><Link href="/billing">Open billing</Link></Button>
          </span>
        </Banner>
      ) : !configured ? (
        <Banner tone="info" className="mb-4">
          The assistant is ready but no model key is configured on this server. Add <code>OPENAI_API_KEY</code> to the
          environment (server-side only) and restart. Nothing else needs changing — the tools already query your data.
        </Banner>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
        <AssistantChat businessName={ctx.business.name} />
        <div className="space-y-3">
          <div className="card-surface p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold"><Sparkles className="h-3.5 w-3.5 text-primary" /> How it works</p>
            <ul className="mt-2 space-y-2 text-[11px] leading-relaxed text-muted-foreground">
              <li>• Your question is matched to a small set of read-only tools: low stock, expiry, wastage, valuation, reorder suggestions and movements.</li>
              <li>• Every tool query is scoped to {ctx.business.name} server-side — no other business can be reached.</li>
              <li>• The assistant cannot create, edit or delete inventory. Actions always require you to use the normal screens.</li>
              <li>• Prompts and tool usage are logged for auditing and rate limiting (60 questions/hour).</li>
            </ul>
          </div>
          <div className="card-surface p-4 text-[11px] leading-relaxed text-muted-foreground">
            <p className="mb-1 text-xs font-semibold text-foreground">Example questions</p>
            <p>“What expires in the next three days and what is it worth?”</p>
            <p className="mt-2">“Compare this month&apos;s wastage with the products I sell most.”</p>
            <p className="mt-2">“Which supplier&apos;s products are most often below minimum?”</p>
          </div>
        </div>
      </div>
    </div>
  );
}
