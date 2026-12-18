import Link from "next/link";
import { BrandBadge } from "@/components/brand-logo";

/** Footer links only pages the header does not show, so every link appears once per page. */
const FOOTER_LINKS = [
  { href: "/developer", label: "Developer" },
  { href: "/refunds", label: "Refund policy" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms of service" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="container-page flex flex-col gap-6 py-12 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-sm space-y-3">
          <Link href="/" className="inline-flex items-center gap-2.5 font-semibold">
            <BrandBadge className="h-8 w-8" />
            <span className="font-display text-base tracking-tight">StockPilot AI</span>
          </Link>
          <p className="text-xs leading-relaxed text-muted-foreground">
            AI-powered inventory and expiry management for groceries, restaurants, kitchens and warehouses. Built for
            operators around the world.
          </p>
        </div>
        <nav aria-label="More pages" className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:flex sm:flex-wrap sm:items-center sm:gap-x-6">
          {FOOTER_LINKS.map((item) => (
            <Link key={item.href} href={item.href} className="footer-link text-muted-foreground hover:text-primary">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p>© {new Date().getFullYear()} StockPilot AI. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p>Made for food businesses that cannot afford to waste stock.</p>
            <a
              href="https://postyourstartup.co"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] leading-none text-muted-foreground hover:border-primary/40 hover:text-primary"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3" aria-hidden="true">
                <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
                <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
              </svg>
              Featured on PostYourStartup
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
