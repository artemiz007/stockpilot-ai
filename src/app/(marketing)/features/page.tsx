import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bot,
  CalendarClock,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  MessagesSquare,
  PackageSearch,
  RefreshCw,
  ScanBarcode,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Features",
  description: "Inventory, batch expiry tracking, low-stock alerts, reports, purchase orders, team chat and an AI assistant that answers from your real data.",
  path: "/features",
  image: "/og/features.png",
});

const SECTIONS = [
  {
    icon: PackageSearch,
    title: "Inventory management",
    body: "Products with SKU, barcode, category, supplier, unit, cost and selling price, storage location and images.",
    points: [
      "Multiple batches per product, each with its own expiry and quantity",
      "Safe deletion (archived, history preserved) instead of hard deletes",
      "Search by name, SKU or barcode; filter by category, low stock or expiring",
      "Bulk CSV import and export with a documented template",
    ],
  },
  {
    icon: RefreshCw,
    title: "Stock movement ledger",
    body: "Every change is a transaction: received, issued, sold, damaged, expired, adjusted or returned.",
    points: [
      "Database transactions keep batch and product balances consistent",
      "FIFO batch consumption on issues, with manual batch override",
      "Immutable rows enforced by a database trigger",
      "Reference numbers, notes and the responsible user on every row",
    ],
  },
  {
    icon: CalendarClock,
    title: "Expiry intelligence",
    body: "Optional per product: only perishables are tracked, so nothing else gets noisy alerts.",
    points: [
      "Notification ladder at 30 / 14 / 7 / 3 / 0 days, fully customisable",
      "One alert per batch per threshold — duplicates are impossible",
      "Expired, 3-day, 7-day and 30-day buckets with value at risk",
      "Monthly expiry trend and wastage breakdown by product",
    ],
  },
  {
    icon: Bot,
    title: "AI inventory assistant",
    body: "A conversational layer over your own database, using tool calls — never free-form guesses.",
    points: [
      "Answers only from authorised queries scoped to your business",
      "Read-only tools: stock changes always require a human",
      "Usage logged per business, rate limited hourly",
      "Available on Business and Professional plans",
    ],
  },
  {
    icon: BarChart3,
    title: "Analytics and reporting",
    body: "Valuation, activity, wastage and reorder figures — published as downloadable CSV or scheduled email.",
    points: [
      "Date filters for activity and wastage windows",
      "Category distribution and monthly in/out/waste trends",
      "Daily, weekly and monthly reports in your timezone",
      "Delivered by email and WhatsApp where configured",
    ],
  },
  {
    icon: Users,
    title: "Team and roles",
    body: "Owners see everything. Staff can manage stock but never billing or another business's data.",
    points: [
      "Invite staff by email with a single-use token",
      "Role checks on the server for every action",
      "Staff limits enforced by your plan",
      "Audit log of sensitive actions",
    ],
  },
  {
    icon: MessagesSquare,
    title: "Team chat",
    body: "One shared room per business, so the shop floor and the office read the same note.",
    points: [
      "Included on plans where the owner turns it on",
      "Every owner and staff member sees the same room",
      "Messages are scoped to your business on every request",
      "Text only: no files, no direct messages, no noise",
    ],
  },
  {
    icon: Landmark,
    title: "Subscriptions and billing",
    body: "Starter, Business and Professional plans with monthly or annual billing and 14-day trials.",
    points: [
      "Paddle checkout with signature-verified, idempotent webhooks",
      "Provider-agnostic adapter for local payment providers",
      "Invoices, upgrades, downgrades and cancellation at period end",
      "Plan limits enforced server-side, never from the client",
    ],
  },
  {
    icon: ShieldCheck,
    title: "Security and reliability",
    body: "Built as a multi-tenant system from the first table.",
    points: [
      "Tenant id resolved from session, verified on every query",
      "Rate-limited AI and auth endpoints",
      "Row-level security policies for Supabase deployments",
      "No service keys in the browser; secrets only in env",
    ],
  },
  {
    icon: FileSpreadsheet,
    title: "Migration without pain",
    body: "Bring your spreadsheet. Keep your product list. Skip the manual typing.",
    points: [
      "CSV template covering every supported column",
      "Row-level validation with clear error messages",
      "Sample catalogue generated on request",
      "Export anytime — your data is yours",
    ],
  },
];

export default function FeaturesPage() {
  return (
    <>
      <section className="border-b border-border">
        <div className="container-page py-16">
          <Badge tone="default" className="mb-4" data-reveal>
            <LayoutDashboard className="h-3 w-3" /> Product walkthrough
          </Badge>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl" data-reveal>
            A complete inventory operating system, not a dashboard <span className="text-shimmer">skin</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base" data-reveal>
            StockPilot AI is opinionated about one thing: inventory records must be accurate, attributed and reviewable.
            Everything else — alerts, reports, AI answers — is built on that foundation.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="container-page grid gap-4 md:grid-cols-2">
          {SECTIONS.map((section) => (
            <div key={section.title} className="card-surface spotlight hover-group p-6" data-reveal data-spotlight>
              <div className="icon-tile flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
                <section.icon className="h-4 w-4" />
              </div>
              <h2 className="mt-3 text-base font-semibold">{section.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
              <ul className="mt-4 space-y-2">
                {section.points.map((p) => (
                  <li key={p} className="flex gap-2 text-sm text-muted-foreground">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="container-page mt-12 flex flex-col items-start gap-3 card-surface spotlight rounded-xl p-6 sm:flex-row sm:items-center sm:justify-between" data-reveal data-spotlight>
          <div>
            <p className="text-sm font-semibold">See it with your own products</p>
            <p className="text-sm text-muted-foreground">Import a CSV during onboarding — the trial includes every core feature.</p>
          </div>
          <Button asChild>
            <Link href="/register">Start free trial <ArrowRight className="h-4 w-4" /></Link>
          </Button>
        </div>
      </section>
    </>
  );
}
