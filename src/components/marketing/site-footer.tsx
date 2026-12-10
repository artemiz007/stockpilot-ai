import Link from "next/link";
import { BrandMark } from "@/components/brand-logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BrandMark className="h-[18px] w-[18px]" />
            </span>
            StockPilot AI
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            AI-powered inventory and expiry management for groceries, restaurants, kitchens and warehouses. Built for operators in the UAE and beyond.
          </p>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/features" className="hover:text-primary">Features</Link></li>
            <li><Link href="/pricing" className="hover:text-primary">Pricing</Link></li>
            <li><Link href="/register" className="hover:text-primary">Start free trial</Link></li>
            <li><Link href="/login" className="hover:text-primary">Sign in</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Company</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/about" className="hover:text-primary">About</Link></li>
            <li><Link href="/contact" className="hover:text-primary">Contact</Link></li>
            <li><Link href="/developer" className="hover:text-primary">Developer</Link></li>
            <li><Link href="/faq" className="hover:text-primary">FAQ</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Legal</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/refunds" className="hover:text-primary">Refund policy</Link></li>
            <li><Link href="/privacy" className="hover:text-primary">Privacy policy</Link></li>
            <li><Link href="/terms" className="hover:text-primary">Terms of service</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} StockPilot AI. All rights reserved.</p>
          <p>Made for food businesses that cannot afford to waste stock.</p>
        </div>
      </div>
    </footer>
  );
}
