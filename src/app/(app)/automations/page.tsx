import Link from "next/link";
import { Play, Sparkles } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Banner, SubmitButton } from "@/components/ui/feedback";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PageHeader, StatCard } from "@/components/page-header";
import { RuleCard } from "@/components/automations/rule-card";
import { runAutomationsNowAction, resolveFindingAction } from "@/app/actions/automations";
import { automationHistory, automationSummary, openFindings, RULES, rulesForBusiness } from "@/lib/automations";
import { formatMoney } from "@/lib/domain";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Automations" };
export const dynamic = "force-dynamic";

const KIND_LABEL: Map<string, string> = new Map(RULES.map((rule) => [rule.kind as string, rule.name]));

/** Formats a run time once, on the server, in the business timezone. */
function formatLastRun(value: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone || "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

export default async function AutomationsPage({
  searchParams,
}: {
  searchParams: Promise<{ ran?: string; rules?: string; error?: string }>;
}) {
  const ctx = await requireBusiness();
  const params = await searchParams;
  const isOwner = ctx.membership.role === "owner";
  const fullAccess = ctx.entitlements.access === "full";

  const [rules, findings, summary, history] = await Promise.all([
    rulesForBusiness(ctx.business.id),
    openFindings(ctx.business.id),
    automationSummary(ctx.business.id),
    automationHistory(ctx.business.id),
  ]);

  const enabledCount = rules.filter((rule) => rule.enabled).length;

  return (
    <div>
      <PageHeader
        title="Automations"
        description="Rules that watch your stock and do the routine work for you: draft the restock order, flag expiring batches, find dead stock and set better reorder points. You always approve the money."
        actions={
          isOwner ? (
            <form action={runAutomationsNowAction}>
              <SubmitButton variant="outline" size="sm" disabled={!fullAccess || enabledCount === 0}>
                <Play className="h-4 w-4" /> Run enabled rules now
              </SubmitButton>
            </form>
          ) : null
        }
      />

      {params.ran ? (
        <Banner tone="success" className="mb-4">
          Ran {params.rules ?? "0"} {Number(params.rules ?? 0) === 1 ? "rule" : "rules"} and produced {params.ran}{" "}
          {Number(params.ran) === 1 ? "action" : "actions"}. Open findings appear below.
        </Banner>
      ) : null}
      {params.error === "subscription" ? (
        <Banner tone="warning" className="mb-4">
          Your subscription is not active, so automations cannot create anything. Open Billing to restore full access.
        </Banner>
      ) : null}
      {!isOwner ? (
        <Banner tone="info" className="mb-4">
          You are signed in as staff. You can read the results, but only the business owner can change the rules.
        </Banner>
      ) : null}
      {isOwner && !fullAccess ? (
        <Banner tone="warning" className="mb-4">
          Your plan is read-only right now. Rules can be saved, but they do nothing until the subscription is active.
        </Banner>
      ) : null}

      <div className="stagger grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Open actions"
          value={summary.open}
          hint="Waiting for a person"
          tone={summary.open > 0 ? "warning" : "default"}
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label="Value in play"
          value={formatMoney(summary.totalValue, ctx.business.currency)}
          hint="Stock cost the rules flagged"
        />
        <StatCard label="Rules on" value={`${enabledCount} of ${rules.length}`} hint="Each rule runs once a day" />
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {rules.map((rule) => (
          <RuleCard
            key={rule.kind}
            kind={rule.kind}
            name={rule.name}
            summary={rule.summary}
            cadence={rule.cadence}
            fields={rule.fields.map((field) => ({ key: field.key, label: field.label, hint: field.hint, min: field.min, max: field.max }))}
            config={rule.config}
            enabled={rule.enabled}
            lastRunLabel={rule.lastRunAt ? formatLastRun(rule.lastRunAt, ctx.business.timezone) : null}
            canEdit={isOwner}
          />
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>What needs a decision</CardTitle>
          <span className="text-[11px] text-muted-foreground">Newest first · up to 60 open items</span>
        </CardHeader>
        <CardContent className="p-0">
          {findings.length === 0 ? (
            <EmptyState
              title="Nothing waiting"
              description="Switch on a rule above, then run it. Draft orders, clearance suggestions and dead stock will show here."
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Finding</TH>
                  <TH>Rule</TH>
                  <TH align="right">Value</TH>
                  <TH align="right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {findings.map((finding) => (
                  <TR key={finding.id}>
                    <TD className="max-w-xl">
                      <p className="font-medium">{finding.title}</p>
                      {finding.detail ? (
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{finding.detail}</p>
                      ) : null}
                      {finding.suggestion ? <p className="mt-1 text-[11px] text-primary">{finding.suggestion}</p> : null}
                      {finding.purchase_order_id ? (
                        <Link href="/purchase-orders" className="mt-1 inline-block text-[11px] underline">
                          Open purchase orders
                        </Link>
                      ) : null}
                    </TD>
                    <TD>
                      <Badge tone={finding.severity === "critical" ? "danger" : finding.severity === "warning" ? "warning" : "muted"}>
                        {KIND_LABEL.get(finding.kind) ?? finding.kind}
                      </Badge>
                      <p className="mt-1 text-[10px] text-muted-foreground">{formatDate(finding.created_at)}</p>
                    </TD>
                    <TD align="right" className="tabular-nums">
                      {formatMoney(Number(finding.value_at_risk), ctx.business.currency)}
                    </TD>
                    <TD align="right">
                      {isOwner ? (
                        <span className="inline-flex gap-1">
                          <form action={resolveFindingAction}>
                            <input type="hidden" name="id" value={finding.id} />
                            <input type="hidden" name="status" value="done" />
                            <Button type="submit" size="sm" variant="ghost">Done</Button>
                          </form>
                          <form action={resolveFindingAction}>
                            <input type="hidden" name="id" value={finding.id} />
                            <input type="hidden" name="status" value="dismissed" />
                            <Button type="submit" size="sm" variant="ghost">Dismiss</Button>
                          </form>
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">Owner only</span>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Run history</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-xs text-muted-foreground">No rule has run yet.</p>
          ) : (
            <ul className="divide-y divide-border text-xs">
              {history.map((run: any, index: number) => (
                <li key={`${run.name}-${index}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="font-medium">
                    {KIND_LABEL.get(String(run.name).replace("automations:", "")) ?? run.name}
                  </span>
                  <span className="text-muted-foreground">{run.stats?.summary ?? run.error ?? "No change"}</span>
                  <span className="flex items-center gap-2">
                    <Badge tone={run.status === "success" ? "success" : run.status === "failed" ? "danger" : "muted"}>
                      {run.status}
                    </Badge>
                    <span className="text-muted-foreground">{formatDate(run.started_at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
        Automations never receive stock, write stock off or pay a supplier. They prepare the work and leave the decision
        with you. Each rule runs once a day, in your business timezone.
      </p>
    </div>
  );
}
