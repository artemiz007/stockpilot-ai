import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { sql } from "@/lib/db";
import { billingConfigured, checkoutAvailable, invoiceHistory, listPlans, platformVatRate, subscriptionSummary } from "@/lib/billing";
import { annualSavingPercent, formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Banner } from "@/components/ui/feedback";
import { PlanActions, CancelButton } from "@/components/billing/plan-actions";
import { PaymentCompleteBanner } from "@/components/billing/payment-complete-banner";
import { WelcomeTour } from "@/components/onboarding/welcome-tour";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Billing" };
export const dynamic = "force-dynamic";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{
    canceled?: string;
    changed?: string;
    dev_activated?: string;
    portal?: string;
    checkout?: string;
    paid?: string;
  }>;
}) {
  const ctx = await requireBusiness();
  if (ctx.membership.role !== "owner") {
    return <Banner tone="danger">Billing is restricted to the business owner. Ask them to update the subscription.</Banner>;
  }
  const params = await searchParams;
  const [plans, summary, invoices, counts] = await Promise.all([
    listPlans(),
    subscriptionSummary(ctx.business.id),
    invoiceHistory(ctx.business.id),
    sql<any>(
      `select
        (select count(*) from products where business_id=$1 and deleted_at is null)::int as products,
        (select count(*) from business_members where business_id=$1 and status='active')::int as members`,
      [ctx.business.id],
    ),
  ]);

  const usage = counts[0] ?? { products: 0, members: 1 };
  const sub = summary?.row;
  const ent = ctx.entitlements;
  const configured = billingConfigured();
  const paymentsLive = checkoutAvailable();

  return (
    <div>
      <PageHeader
        title="Billing"
        description="Change plan, download invoices and manage renewal."
      />

      {params.checkout === "complete" ? (
        <WelcomeTour
          userName={ctx.user.full_name}
          businessName={ctx.business.name}
          planName={ctx.entitlements.planName}
          paid
          returnTo="/billing?paid=1"
        />
      ) : null}
      {params.checkout === "complete" || params.paid === "1" ? (
        <PaymentCompleteBanner planName={ctx.entitlements.planName} stripFlag={params.paid === "1"} />
      ) : null}
      {params.canceled ? <Banner tone="warning" className="mb-3">Checkout was cancelled — nothing was charged.</Banner> : null}
      {params.changed ? <Banner tone="success" className="mb-3">Plan updated.</Banner> : null}
      {params.dev_activated ? (
        <Banner tone="info" className="mb-3">
          Development billing mode: the plan was activated without a payment because no card processor is configured. This cannot
          happen in production.
        </Banner>
      ) : null}
      {params.portal === "unavailable" ? (
                  <Banner tone="warning" className="mb-3">The payment portal is unavailable for this account.</Banner>
      ) : null}
      {!configured && !paymentsLive ? (
        <Banner tone="info" className="mb-3">
          Card checkout is not available on this deployment. To move onto a paid plan now,{" "}
          <Link href="/contact" className="underline">request an invoice</Link> — we send payment details and activate the
          plan once the payment is confirmed.
        </Banner>
      ) : null}
      {!configured && paymentsLive ? (
        <Banner tone="info" className="mb-3">
          Development billing mode: no card processor is configured, so switching plan activates it without taking a payment.
          This cannot happen in a production build.
        </Banner>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Current subscription</CardTitle>
            <Badge
              tone={sub?.status === "active" ? "success" : sub?.status === "trialing" ? "info" : "warning"}
            >
              {sub?.status ?? "no subscription"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-2xl font-semibold">{ent.planName}</p>
              <p className="text-xs text-muted-foreground">
                {sub
                  ? `${sub.billing_interval === "year" ? "Annual" : "Monthly"} billing · renewed via ${sub.provider}${
                      sub.cancel_at_period_end ? " · cancels at period end" : ""
                    }`
                  : "Activate a plan to start recording stock movements."}
              </p>
            </div>

            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Products</span>
                  <span>{usage.products} / {ent.productLimit}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="bar-animate h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, (usage.products / Math.max(1, ent.productLimit)) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Team seats</span>
                  <span>{usage.members} / {ent.staffLimit + 1}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="bar-animate h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, (usage.members / Math.max(1, ent.staffLimit + 1)) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-border p-2.5">
                <p className="text-muted-foreground">Trial ends</p>
                <p className="mt-0.5 font-medium">{sub?.trial_ends_at ? formatDate(sub.trial_ends_at) : "—"}</p>
              </div>
              <div className="rounded-lg border border-border p-2.5">
                <p className="text-muted-foreground">Current period ends</p>
                <p className="mt-0.5 font-medium">{sub?.current_period_end ? formatDate(sub.current_period_end) : "—"}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {sub?.cancel_at_period_end ? (
                <CancelButton mode="resume" />
              ) : (
                <CancelButton mode="cancel" />
              )}
              {configured && (sub?.provider === "stripe" || sub?.provider === "paddle") ? (
                <form action="/api/billing/portal" method="post">
                  <Button type="submit" size="sm" variant="outline">Open payment portal</Button>
                </form>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Invoices</CardTitle></CardHeader>
          <CardContent className="p-0">
            {invoices.length > 0 ? (
              <p className="border-b border-border px-4 py-2 text-[11px] text-muted-foreground">
                {platformVatRate() > 0
                  ? `Amounts exclude VAT. StockPilot adds VAT at its platform rate (currently ${platformVatRate()}%) and shows it on each invoice PDF.`
                  : "No VAT is added to these invoices — StockPilot is not VAT-registered, so the amount shown is the amount due."}
              </p>
            ) : null}
            {invoices.length === 0 ? (
              <EmptyState title="No invoices yet" description="Invoices appear here after a successful payment or plan activation." />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Invoice</TH>
                    <TH align="right">Subtotal</TH>
                    <TH align="right">VAT</TH>
                    <TH align="right">Total</TH>
                    <TH>Status</TH>
                    <TH>Issued</TH>
                    <TH align="right">PDF</TH>
                  </TR>
                </THead>
                <TBody>
                  {invoices.map((inv) => {
                    const subtotal = inv.subtotal === null || inv.subtotal === undefined ? Number(inv.amount) : Number(inv.subtotal);
                    const vatAmount = Number(inv.vat_amount || 0);
                    const vatRate = Number(inv.vat_rate || 0);
                    return (
                      <TR key={inv.id}>
                        <TD className="font-mono text-[11px]">{inv.number}</TD>
                        <TD align="right" className="tabular-nums text-xs">{formatMoney(subtotal, inv.currency)}</TD>
                        <TD align="right" className="tabular-nums text-xs">
                          {formatMoney(vatAmount, inv.currency)}
                          {vatRate > 0 ? <span className="block text-[10px] text-muted-foreground">{vatRate}%</span> : null}
                        </TD>
                        <TD align="right" className="tabular-nums text-xs font-medium">{formatMoney(Number(inv.amount), inv.currency)}</TD>
                        <TD><Badge tone={inv.status === "paid" ? "success" : inv.status === "failed" ? "danger" : "muted"}>{inv.status}</Badge></TD>
                        <TD className="text-xs text-muted-foreground">{formatDate(inv.issued_at)}</TD>
                        <TD align="right">
                          <a
                            href={`/api/invoices/${inv.id}/pdf`}
                            className="text-xs font-medium text-primary underline underline-offset-2"
                            target="_blank"
                            rel="noreferrer"
                          >
                            Download
                          </a>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <h2 className="mb-3 mt-6 text-sm font-semibold">Change plan</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {plans.map((plan) => {
          const current = plan.code === ent.planCode;
          const saving = annualSavingPercent(plan.monthly_price, plan.annual_price);
          return (
            <Card key={plan.code} className={current ? "ring-2 ring-primary/50" : ""}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{plan.name}</p>
                  {current ? <Badge tone="default">current</Badge> : null}
                </div>
                <p className="text-2xl font-semibold">
                  {formatMoney(plan.monthly_price, plan.currency)}
                  <span className="text-xs font-normal text-muted-foreground">/mo</span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatMoney(plan.annual_price, plan.currency)}/year{saving > 0 ? ` · save ${saving}%` : ""}
                </p>
                <ul className="space-y-1 text-[11px] text-muted-foreground">
                  {plan.features.map((f: string) => <li key={f}>• {f}</li>)}
                </ul>
                <PlanActions planCode={plan.code} current={current} planName={plan.name} checkoutEnabled={paymentsLive} />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="mt-4 text-[11px] text-muted-foreground">
        Cancelling keeps your access until the end of the paid period; after that the workspace becomes read-only and all data
        remains available to export. Need help? <Link href="/contact" className="underline">Contact us</Link>.
      </p>
    </div>
  );
}
