import Link from "next/link";
import { sql } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({
  title: "FAQ",
  description: "Answers to common questions about StockPilot AI inventory, expiry alerts, plans, billing, trials and account setup.",
  path: "/faq",
  image: "/og/faq.png",
});

const FALLBACK = [
  {
    question: "How do I add my products?",
    answer: "Add products individually from Inventory → Add product, or import a CSV from Inventory → Import. SKU must be unique within your business.",
    category: "inventory",
  },
  {
    question: "How do expiry alerts work?",
    answer: "Enable expiry tracking per product, then record batches with expiry dates. Every night the scheduler checks each batch against your alert ladder and notifies you once per threshold.",
    category: "expiry",
  },
];

export default async function FaqPage() {
  const articles = await sql<any>(
    `select slug, question, answer, category from faq_articles where is_public = true order by sort_order asc, question asc`,
  ).catch(() => FALLBACK as any[]);
  const list = articles.length ? articles : FALLBACK;

  const grouped = list.reduce<Record<string, any[]>>((acc, item) => {
    (acc[item.category] ||= []).push(item);
    return acc;
  }, {});

  return (
    <section className="py-16">
      <div className="container-page max-w-3xl">
        <Badge tone="default" className="mb-4" data-reveal>Knowledge base</Badge>
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl" data-reveal>Frequently asked <span className="text-shimmer">questions</span></h1>
        <p className="mt-3 text-sm text-muted-foreground" data-reveal>
          The same knowledge base powers our AI support assistant inside the app.
        </p>

        <div className="mt-10 space-y-8">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category} data-reveal>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{category}</p>
              <div className="card-surface spotlight divide-y divide-border rounded-xl">
                {items.map((item) => (
                  <details key={item.slug || item.question} className="group p-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium">
                      {item.question}
                      <span className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="card-surface spotlight mt-10 rounded-xl p-6 text-center" data-reveal data-spotlight>
          <p className="text-sm font-semibold">Still stuck?</p>
          <p className="mt-1 text-sm text-muted-foreground">Our team answers within one business day.</p>
          <Button asChild className="mt-4">
            <Link href="/contact">Contact support</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
