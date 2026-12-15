import Link from "next/link";
import { ShieldCheck, CalendarClock, Bot } from "lucide-react";
import { BrandBadge } from "@/components/brand-logo";
import { ThemePicker } from "@/components/theme-picker";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="glass-sidebar relative hidden flex-col justify-between overflow-hidden p-10 text-sidebar-foreground lg:flex">
        <div className="pointer-events-none absolute inset-0 opacity-20 grid-lines" aria-hidden />
        <div className="auth-glow auth-glow-a" aria-hidden />
        <div className="auth-glow auth-glow-b" aria-hidden />
        <Link href="/" className="relative flex items-center gap-2.5 text-base font-semibold text-white">
          <BrandBadge className="h-9 w-9" />
          <span className="font-display text-lg">
            StockPilot <span className="text-primary">AI</span>
          </span>
        </Link>
        <div className="relative max-w-md space-y-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-primary" data-reveal>Cold-Chain OS</p>
          <h2 className="font-display text-3xl font-bold leading-tight text-white" data-reveal>
            The inventory system that works the night shift for you.
          </h2>
          <p className="text-sm leading-relaxed text-sidebar-muted" data-reveal>
            Batch-level expiry tracking, audited stock movements and an AI assistant that answers from your own numbers.
          </p>
          <ul className="space-y-3 text-sm">
            {[
              { icon: CalendarClock, text: "Expiry alerts at 30, 14, 7, 3 and 0 days" },
              { icon: ShieldCheck, text: "Tenant-isolated data and immutable ledger" },
              { icon: Bot, text: "Ask questions in plain language, get real figures" },
            ].map((item) => (
              <li key={item.text} className="hover-group flex items-center gap-3" data-reveal>
                <span className="icon-tile flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-primary">
                  <item.icon className="h-3.5 w-3.5" />
                </span>
                {item.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative font-mono text-xs text-sidebar-muted">© {new Date().getFullYear()} StockPilot AI</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm" data-reveal>
          <div className="mb-8 flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2.5 text-sm font-semibold lg:hidden">
              <BrandBadge className="h-8 w-8" />
              <span className="font-display text-base">
                StockPilot <span className="text-primary">AI</span>
              </span>
            </Link>
            <div className="ml-auto flex items-center gap-1">
              <ThemePicker />
              <ThemeToggle />
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
