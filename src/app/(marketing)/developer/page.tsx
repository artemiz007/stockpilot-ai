import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";

// Prerendered at build time so the photo check below reads the real public/
// directory instead of a serverless function root.
export const dynamic = "force-static";

export const metadata = pageMetadata({
  title: "Developer",
  description: "Who builds StockPilot AI, how it is built, and how to reach the person behind it.",
  path: "/developer",
  image: "/og/developer.png",
});

/** Public photo lives at public/developer.jpg; until it is added the page shows initials. */
function hasPhoto() {
  try {
    return fs.existsSync(path.join(process.cwd(), "public", "developer.jpg"));
  } catch {
    return false;
  }
}

export default function DeveloperPage() {
  const photo = hasPhoto();

  return (
    <>
      <section className="border-b border-border">
        <div className="container-page py-16">
          <Badge tone="default" className="mb-4" data-reveal>
            Developer
          </Badge>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl" data-reveal>
            One developer, one <span className="text-shimmer">narrow problem</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base" data-reveal>
            StockPilot AI is built and supported by a single developer. There is no account manager between you and the
            code — bug reports, feature requests and awkward questions all reach the same person.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="container-page grid gap-10 md:grid-cols-[320px_1fr]">
          <div className="space-y-5" data-reveal>
            <div className="card-surface spotlight overflow-hidden rounded-xl">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/developer.jpg"
                  alt="Portrait of the developer behind StockPilot AI"
                  width={640}
                  height={640}
                  className="aspect-square w-full object-cover"
                />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center bg-muted">
                  <span className="text-6xl font-semibold tracking-tight text-muted-foreground">GN</span>
                </div>
              )}
            </div>

            <div>
              <p className="text-lg font-semibold">Gokul Nandakumar</p>
              <p className="text-sm text-muted-foreground">Founder &amp; developer</p>
            </div>

            <div className="card-surface spotlight space-y-3 rounded-lg p-4 text-sm">
              {[
                { label: "Based in", value: "India" },
                { label: "Building since", value: "2026" },
                { label: "Stack", value: "Next.js · PostgreSQL" },
                { label: "Payments", value: "Paddle (merchant of record)" },
              ].map((item) => (
                <div key={item.label} className="flex items-baseline justify-between gap-3">
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</span>
                  <span className="text-right text-sm font-medium">{item.value}</span>
                </div>
              ))}
            </div>

            <Button asChild variant="outline" className="w-full">
              <Link href="/contact">Contact me</Link>
            </Button>
          </div>

          <div className="space-y-8">
            <div className="space-y-4 text-sm leading-relaxed text-muted-foreground" data-reveal>
              <h2 className="text-xl font-semibold tracking-tight text-foreground">Why I built it</h2>
              <p>
                Food inventory is unforgiving. A crate of tomatoes that turns over the weekend, a best-seller that runs
                out on a Friday, a supplier lead time that is always one day longer than the spreadsheet assumes — none of
                that shows up in a sales report until the money is already gone.
              </p>
              <p>
                The tools I found were either built for a warehouse with a full-time stock controller, or they were a
                spreadsheet that only one person understood. So I built the smaller thing: batch-level stock truth,
                expiry alerts that arrive before the loss, and an audit trail of who changed what.
              </p>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-muted-foreground" data-reveal>
              <h2 className="text-xl font-semibold tracking-tight text-foreground">How it is built</h2>
              <p>
                A Next.js application on PostgreSQL, with multi-tenant isolation enforced server-side on every query.
                Payments run through Paddle, which acts as merchant of record and handles tax and card processing, so card
                details never touch this application.
              </p>
              <p>
                The AI assistant reads from your own tables through a small set of read-only tools. It can explain your
                numbers; it cannot change your stock, because inventory accuracy is not something I will hand to a
                language model.
              </p>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-muted-foreground" data-reveal>
              <h2 className="text-xl font-semibold tracking-tight text-foreground">What to expect</h2>
              <ul className="space-y-2">
                {[
                  "You talk to the person who writes the code — no ticket queue, no first-line script.",
                  "If something is broken, I would rather hear it early than have you work around it.",
                  "Your data stays exportable: products, transactions and invoices, whenever you ask.",
                  "Scope stays narrow on purpose. Stock accuracy and alerting, not a full ERP.",
                ].map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card py-14">
        <div className="container-page flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between" data-reveal>
          <div>
            <p className="text-lg font-semibold">Something unclear, or something missing?</p>
            <p className="text-sm text-muted-foreground">Send a message — it reaches me directly, not a support queue.</p>
          </div>
          <Button asChild>
            <Link href="/contact">Contact</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
