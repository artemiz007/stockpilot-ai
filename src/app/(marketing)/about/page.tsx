import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "About",
  description: "Why StockPilot AI exists, how we build it, and what we focus on: accurate stock, useful alerts and data you own.",
  path: "/about",
  image: "/og/about.png",
});

export default function AboutPage() {
  return (
    <>
      <section className="border-b border-border">
        <div className="container-page py-16">
          <Badge tone="default" className="mb-4" data-reveal>Our focus</Badge>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl" data-reveal>
            Built for the <span className="text-shimmer">3am stock question</span>, not the boardroom slide
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base" data-reveal>
            Small food businesses lose margin in ways that never show up in a sales report: a crate of tomatoes that quietly
            turns, a best-seller that runs out on a Friday, a supplier lead time that is always one day longer than expected.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="container-page grid gap-10 md:grid-cols-[1.2fr_1fr]">
          <div className="space-y-5 text-sm leading-relaxed text-muted-foreground" data-reveal>
            <p>
              StockPilot AI exists because the alternative was a spreadsheet that only one person understood. We built the
              system we wanted while running food inventory: batch-level truth, alerts that arrive before the problem, and a
              clear audit trail of who changed what.
            </p>
            <p>
              We deliberately keep scope focused. We do not try to be an accounting suite, a POS replacement or a full ERP.
              We do one job extremely well: keeping stock accurate and getting the right information to the right person at
              the right time — automatically.
            </p>
            <p>
              The AI assistant is not a chatbot bolted onto a marketing page. It answers from your own tables through a small
              set of read-only tools, and it says “I do not have that data” when it does not. It cannot modify stock, because
              inventory accuracy is not something we will delegate to a language model.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: "Built for", value: "Food & retail" },
                { label: "Region", value: "Global" },
                { label: "Model", value: "SaaS subscription" },
              ].map((item) => (
                <div key={item.label} className="card-surface spotlight p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                  <p className="mt-1 text-sm font-medium">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            {[
              { title: "Accuracy first", body: "A wrong stock number is worse than no number. Every figure is derived from a recorded transaction." },
              { title: "Automation with restraint", body: "Scheduled work, deduplicated alerts, no surprise charges, no automatic purchase orders." },
              { title: "Own your data", body: "CSV export for products and transactions, invoices on demand, no lock-in clauses." },
            ].map((item) => (
              <div key={item.title} className="card-surface spotlight hover-group p-5" data-reveal data-spotlight>
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card py-14">
        <div className="container-page flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between" data-reveal>
          <div>
            <p className="text-lg font-semibold">Want a walkthrough with your own product list?</p>
            <p className="text-sm text-muted-foreground">Send us a CSV or a photo of your shelf count — we will map it for you.</p>
          </div>
          <Button asChild>
            <Link href="/contact">Contact the team</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
