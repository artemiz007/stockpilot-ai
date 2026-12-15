import Link from "next/link";
import { BrandBadge } from "@/components/brand-logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 font-semibold">
            <BrandBadge className="h-8 w-8" />
            <span className="font-display text-base tracking-tight">StockPilot AI</span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            AI-powered inventory and expiry management for groceries, restaurants, kitchens and warehouses. Built for operators around the world.
          </p>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/features" className="footer-link hover:text-primary">Features</Link></li>
            <li><Link href="/pricing" className="footer-link hover:text-primary">Pricing</Link></li>
            <li><Link href="/register" className="footer-link hover:text-primary">Start free trial</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Company</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/about" className="footer-link hover:text-primary">About</Link></li>
            <li><Link href="/contact" className="footer-link hover:text-primary">Contact</Link></li>
            <li><Link href="/help" className="footer-link hover:text-primary">Help center</Link></li>
            <li><Link href="/developer" className="footer-link hover:text-primary">Developer</Link></li>
            <li><Link href="/faq" className="footer-link hover:text-primary">FAQ</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Legal</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/refunds" className="footer-link hover:text-primary">Refund policy</Link></li>
            <li><Link href="/privacy" className="footer-link hover:text-primary">Privacy policy</Link></li>
            <li><Link href="/terms" className="footer-link hover:text-primary">Terms of service</Link></li>
          </ul>
        </div>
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
