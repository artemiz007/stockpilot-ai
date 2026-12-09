import Link from "next/link";
import { ReorderCalculator } from "@/components/marketing/reorder-calculator";
import {
  ArrowRight,
  BellRing,
  Bot,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  LineChart,
  PackageSearch,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Timer,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listPlans } from "@/lib/billing";
import { formatMoney } from "@/lib/domain";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: CalendarClock,
    title: "Expiry monitoring that never sleeps",
    body: "Every batch keeps its own expiry date. Alerts fire at 30, 14, 7, 3 and 0 days — customisable per business — and never duplicate.",
  },
  {
    icon: PackageSearch,
    title: "Low-stock detection with context",
    body: "Minimum levels per product, compared automatically after every movement. Owners are notified before the shelf is empty.",
  },
  {
    icon: Bot,
    title: "An assistant that reads your real data",
    body: "Ask “what expires this week?” or “what should I order tomorrow?”. Answers come from your records through guarded, read-only queries.",
  },
  {
    icon: Truck,
    title: "Reorder suggestions you can trust",
    body: "Suggested quantities from stock on hand, usage history, supplier lead time and open purchase orders — estimates clearly labelled.",
  },
  {
    icon: ScanBarcode,
    title: "Batches, barcodes and audited stock",
    body: "Multiple batches per product, FIFO consumption, immutable transaction history and safe CSV import/export.",
  },
  {
    icon: ClipboardList,
    title: "Reports delivered, not searched for",
    body: "Daily, weekly and monthly summaries by email and WhatsApp, in your timezone, on a schedule you control.",
  },
];

const STEPS = [
  { icon: Sparkles, title: "Create your account", body: "Two minutes: business profile, currency, timezone and alert preferences. Import inventory or start from the template." },
  { icon: BellRing, title: "Let automation run", body: "Scheduled jobs check expiry and stock levels every night, raise alerts once, and deliver reports on time." },
  { icon: LineChart, title: "Decide with real numbers", body: "Valuation, wastage, expiring stock and reorder quantities — all computed from your own transaction history." },
];

export default async function HomePage() {
  const plans = await listPlans().catch(() => []);
  const cheapest = plans.length ? Math.min(...plans.map((p) => p.monthly_price)) : 15;
  const cheapestCurrency = plans[0]?.currency || "USD";

  return (
    <>
      <section className="relative overflow-hidden border-b border-border">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-60" aria-hidden />
        <div className="container-page relative py-20 md:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <Badge tone="default" className="mb-5">
              <Sparkles className="h-3 w-3" /> Built for food inventory
            </Badge>
            <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">
              Stop counting stock.{" "}
              <br className="hidden sm:block" />
              <span className="text-primary">Start knowing it.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
              StockPilot AI tracks every batch and expiry date across your shelves, warns you before stock runs out or
              goes off, and answers inventory questions in plain language — for groceries, restaurants, cloud kitchens
              and warehouses.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/register">
                  Start 14-day free trial <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/pricing">See pricing from {formatMoney(cheapest, cheapestCurrency)}/mo</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">No card required to start · Cancel anytime · Data export in one click</p>
          </div>

          <div className="mx-auto mt-16 max-w-5xl">
            <div className="card-surface overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border bg-muted/60 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-danger/50" />
                <span className="h-2.5 w-2.5 rounded-full bg-warning/50" />
                <span className="h-2.5 w-2.5 rounded-full bg-success/50" />
                <span className="ml-3 text-[11px] text-muted-foreground">stockpilotai.trade/dashboard</span>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-4">
                {[
                  { label: "Inventory value", value: "AED 82,410", hint: "+4.2% vs last month" },
                  { label: "Low stock", value: "7 products", hint: "3 out of stock" },
                  { label: "Expiring in 7 days", value: "24 batches", hint: "AED 3,180 at risk" },
                  { label: "Wastage (30d)", value: "AED 640", hint: "−18% vs last month" },
                ].map((m) => (
                  <div key={m.label} className="rounded-lg border border-border bg-background/60 p-3">
                    <p className="text-[11px] text-muted-foreground">{m.label}</p>
                    <p className="mt-1 text-lg font-semibold">{m.value}</p>
                    <p className="text-[11px] text-muted-foreground">{m.hint}</p>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 border-t border-border p-5 md:grid-cols-3">
                {[
                  { title: "Expiring soon", rows: ["Fresh milk 1L · 12 units · 2 days", "Chicken breast · 8 kg · 3 days", "Yoghurt 500g · 20 units · 5 days"] },
                  { title: "Reorder recommended", rows: ["Basmati rice 5kg · order 24", "Olive oil 1L · order 18", "Tomato paste · order 30"] },
                  { title: "Assistant", rows: ["“What should I purchase tomorrow?”", "→ 6 items, AED 1,240 estimated", "Based on 30-day usage and lead time"] },
                ].map((col) => (
                  <div key={col.title} className="rounded-lg border border-border p-3">
                    <p className="mb-2 text-xs font-semibold">{col.title}</p>
                    <ul className="space-y-1.5 text-[11px] text-muted-foreground">
                      {col.rows.map((row) => (
                        <li key={row} className="flex gap-1.5">
                          <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-primary" />
                          {row}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">Illustrative dashboard. Your data is your own.</p>
          </div>
        </div>
      </section>

      <section className="border-b border-border py-16">
        <div className="container-page grid gap-8 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="flex gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                <step.icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Step {i + 1}</p>
                <h3 className="mt-1 text-sm font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-b border-border py-16">
        <div className="container-page grid gap-8 md:grid-cols-[0.85fr_1.15fr] md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">The sum that stops a stock-out</p>
            <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight">Know the number before you run out</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              StockPilot AI runs this sum for every product, every night, then turns it into an order you can send. Move a
              slider and watch the reorder point change.
            </p>
          </div>
          <ReorderCalculator />
        </div>
      </section>

      <section className="py-20">
        <div className="container-page">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight">Everything an inventory team actually needs</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              No bloated ERP. A focused system that replaces the spreadsheet, the whiteboard and the “did anyone check the
              fridge?” group chat.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="card-surface p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
                  <f.icon className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-sm font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card py-16">
        <div className="container-page grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Every number is traceable to a transaction</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Stock quantities are never overwritten silently. Receipts, sales, damage, expiry write-offs and adjustments
              all create immutable, attributed transactions inside a database transaction — so balances stay consistent and
              auditors stay happy.
            </p>
            <ul className="mt-5 space-y-2.5">
              {[
                "Batch-level quantities with FIFO consumption on issue",
                "Immutable stock transaction ledger with user attribution",
                "Per-business isolation enforced server-side on every query",
                "Role-based access: owners manage billing, staff manage stock only",
                "Webhook signature verification and idempotent payment processing",
              ].map((item) => (
                <li key={item} className="flex gap-2 text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="text-muted-foreground">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: ShieldCheck, title: "Tenant isolation", body: "Business id is resolved from the session, never from the request body." },
              { icon: Timer, title: "Scheduled by default", body: "Expiry, low stock and reports run without anyone opening a browser." },
              { icon: BellRing, title: "No alert spam", body: "Deduplicated alerts: one per batch per threshold, ever." },
              { icon: LineChart, title: "Real analytics", body: "Valuation, wastage and reorder figures from your transaction history." },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-border p-4">
                <item.icon className="h-4 w-4 text-primary" />
                <p className="mt-2 text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="container-page">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">Pricing that fits a single shop or a group</h2>
              <p className="mt-2 text-sm text-muted-foreground">14-day free trial on every plan. Monthly or annual.</p>
            </div>
            <Button asChild variant="outline">
              <Link href="/pricing">Compare plans <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {plans.map((plan) => (
              <div key={plan.code} className="card-surface flex flex-col p-6">
                <p className="text-sm font-semibold">{plan.name}</p>
                <p className="mt-2 text-3xl font-semibold">
                  {formatMoney(plan.monthly_price, plan.currency)}
                  <span className="text-sm font-normal text-muted-foreground">/mo</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{plan.description}</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  {plan.features.map((f: string) => (
                    <li key={f} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild className="mt-6" variant={plan.code === "business" ? "default" : "outline"}>
                  <Link href={`/register?plan=${plan.code}`}>Start with {plan.name}</Link>
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card py-16">
        <div className="container-page text-center">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Your inventory, finally on autopilot</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
            Set it up once. Import your products, set minimum levels and expiry rules, and let the automation handle the rest.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/register">Create your account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/contact">Talk to us</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
