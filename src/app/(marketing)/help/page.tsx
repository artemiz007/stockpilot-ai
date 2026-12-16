import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HelpCenter } from "@/components/marketing/help-center";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Help center",
  description: "Step-by-step guides for the StockPilot AI console, inventory, expiry alerts, reports, team, billing and troubleshooting.",
  path: "/help",
  image: "/og/help.png",
});

export default function HelpPage() {
  return (
    <>
      <section className="border-b border-border">
        <div className="container-page py-14 md:py-16">
          <Badge tone="default" className="mb-4" data-reveal>
            <BookOpen className="h-3 w-3" aria-hidden="true" /> Help center
          </Badge>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl" data-reveal>
            How to run your stock in <span className="text-shimmer">StockPilot AI</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base" data-reveal>
            Learn each screen in the console, from your first product and stock movement to expiry alerts, purchase orders, reports, team access and billing.
          </p>
          <div className="mt-6 flex flex-wrap gap-2" data-reveal>
            <Button asChild size="sm">
              <Link href="/register">
                Start free trial <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard">Open console</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/contact">Contact support</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="py-10 md:py-12">
        <div className="container-page max-w-6xl">
          <HelpCenter />
        </div>
      </section>
    </>
  );
}
