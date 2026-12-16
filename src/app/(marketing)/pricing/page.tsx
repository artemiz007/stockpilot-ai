import Link from "next/link";
import { CheckCircle2, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listPlans } from "@/lib/billing";
import { annualSavingPercent, formatMoney } from "@/lib/domain";
import { PlanBuilder } from "@/components/marketing/plan-builder";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({
  title: "Pricing",
  description: "Simple StockPilot AI pricing for Starter, Business and Professional plans. Every plan starts with a 14-day free trial.",
  path: "/pricing",
  image: "/og/pricing.png",
});

const COMPARISON: {
  label: string;
  starter?: boolean | string;
  business?: boolean | string;
  professional?: boolean | string;
  flag?: "team_chat_enabled";
}[] = [
  { label: "Tracked products", starter: "100", business: "1,000", professional: "10,000" },
  { label: "Staff accounts", starter: "1", business: "5", professional: "25" },
  { label: "Batch & expiry tracking", starter: true, business: true, professional: true },
  { label: "Low-stock alerts", starter: true, business: true, professional: true },
  { label: "Monthly reports", starter: true, business: true, professional: true },
  { label: "Daily & weekly reports", starter: false, business: true, professional: true },
  { label: "AI inventory assistant", starter: false, business: true, professional: true },
  { label: "WhatsApp alerts", starter: false, business: true, professional: true },
  { label: "Reorder recommendations", starter: false, business: true, professional: true },
  { label: "Advanced analytics", starter: false, business: false, professional: true },
  { label: "Team chat", flag: "team_chat_enabled" },
  { label: "Audit log & exports", starter: false, business: true, professional: true },
  { label: "Priority support", starter: false, business: false, professional: true },
];

export default async function PricingPage() {
  const plans = await listPlans().catch(() => []);

  return (
    <>
      <section className="border-b border-border">
        <div className="container-page py-16 text-center">
          <Badge tone="default" className="mb-4" data-reveal>Simple, honest pricing</Badge>
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl" data-reveal>Pay for the stock you <span className="text-shimmer">manage</span></h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base" data-reveal>
            Every plan includes a 14-day free trial, batch-level expiry tracking and audited stock movements. Prices in
            USD, billed monthly or annually.
          </p>
        </div>
      </section>

      <section className="py-14">
        <div className="container-page grid gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const saving = annualSavingPercent(plan.monthly_price, plan.annual_price);
            return (
              <div
                key={plan.code}
                data-reveal
                data-spotlight
                className={`card-surface spotlight lift flex flex-col p-6 ${plan.code === "business" ? "ring-2 ring-primary/60" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">{plan.name}</p>
                  {plan.code === "business" ? <Badge tone="default">Most popular</Badge> : null}
                </div>
                <p className="mt-3 text-3xl font-semibold">
                  {formatMoney(plan.monthly_price, plan.currency)}
                  <span className="text-sm font-normal text-muted-foreground">/month</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  or {formatMoney(plan.annual_price, plan.currency)}/year{saving > 0 ? ` — save ${saving}%` : ""}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{plan.description}</p>
                <ul className="mt-5 flex-1 space-y-2 text-sm">
                  {plan.features.map((f: string) => (
                    <li key={f} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild className="mt-6" variant={plan.code === "business" ? "default" : "outline"}>
                  <Link href={`/register?plan=${plan.code}`}>Start {plan.trial_days}-day trial</Link>
                </Button>
              </div>
            );
          })}
        </div>
        <p className="container-page mt-4 text-center text-xs text-muted-foreground">
          Prices exclude VAT. Annual plans are billed once per year. You can change or cancel at any time.
        </p>
      </section>

      <section className="border-t border-border py-14">
        <div className="container-page">
          <h2 className="text-xl font-semibold tracking-tight" data-reveal>Plan comparison</h2>
          <div className="card-surface spotlight mt-6 overflow-x-auto rounded-xl p-4" data-reveal data-spotlight>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Feature</th>
                  {plans.map((p) => (
                    <th key={p.code} className="w-40 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {COMPARISON.map((row) => (
                  <tr key={row.label}>
                    <td className="py-3 pr-4 text-sm">{row.label}</td>
                    {plans.map((plan) => {
                      const values = row as Record<string, boolean | string | undefined>;
                      const value = row.flag ? Boolean((plan as any)[row.flag]) : (values[plan.code] ?? false);
                      return (
                        <td key={plan.code} className="py-3 text-center">
                          {typeof value === "string" ? (
                            <span className="text-sm font-medium">{value}</span>
                          ) : value ? (
                            <CheckCircle2 className="mx-auto h-4 w-4 text-primary" />
                          ) : (
                            <Minus className="mx-auto h-4 w-4 text-muted-foreground/50" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="custom-plan" className="border-t border-border py-14">
        <div className="container-page">
          <div className="max-w-2xl" data-reveal>
            <Badge tone="default" className="mb-3">Custom plan</Badge>
            <h2 className="text-2xl font-semibold tracking-tight">Build a plan around your business</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Track more products, add more staff seats, pick only the features you use and choose how long you want to
              pay for. The price updates as you change it. We confirm every quote in writing before anything is charged.
            </p>
          </div>
          <div className="mt-6" data-reveal>
            <PlanBuilder />
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card py-14">
        <div className="container-page grid gap-8 md:grid-cols-3">
          {[
            { q: "What happens after the trial?", a: "Your account moves to read-only: you keep access to all data, exports and reports already generated, but creating products or movements requires an active plan." },
            { q: "Can I change plan later?", a: "Yes. Upgrades apply immediately; downgrades apply at the end of the current period so you do not lose paid time." },
            { q: "Do you charge per user?", a: "No. Each plan includes a staff limit, and owners are always free. Extra staff simply require the next plan up." },
          ].map((item) => (
            <div key={item.q} className="card-surface spotlight p-5" data-reveal data-spotlight>
              <p className="text-sm font-semibold">{item.q}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
