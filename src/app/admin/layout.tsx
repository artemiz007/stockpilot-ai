import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { logoutAction } from "@/app/actions/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { BrandBadge } from "@/components/brand-logo";
import { ThemePicker } from "@/components/theme-picker";
import { ThemeToggle } from "@/components/theme-toggle";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSuperAdmin();

  return (
    <div className="min-h-screen bg-background">
      <header className="glass-bar sticky top-0 z-40 border-b">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
              <BrandBadge className="h-7 w-7" />
              <span className="font-display text-base">
                StockPilot <span className="text-primary">Admin</span>
              </span>
            </Link>
            <Badge tone="warning">platform</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="hidden text-xs text-muted-foreground hover:text-foreground sm:inline">
              Business dashboard
            </Link>
            <Link href="/account" className="hidden text-xs text-muted-foreground hover:text-foreground sm:inline">
              Profile
            </Link>
            <span className="hidden font-mono text-[11px] text-muted-foreground md:inline">{user.email}</span>
            <form action={logoutAction}>
              <button type="submit" className="text-xs text-muted-foreground hover:text-foreground">
                Sign out
              </button>
            </form>
            <div className="flex items-center gap-1">
              <ThemePicker />
              <ThemeToggle />
            </div>
          </div>
        </div>
        <AdminNav />
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
