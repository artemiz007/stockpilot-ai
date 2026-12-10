import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { ThemePicker } from "@/components/theme-picker";
import { Badge } from "@/components/ui/badge";
import { logoutAction } from "@/app/actions/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { BrandMark } from "@/components/brand-logo";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSuperAdmin();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <BrandMark className="h-3.5 w-3.5" />
              </span>
              StockPilot <span className="text-primary">Admin</span>
            </Link>
            <Badge tone="warning">platform</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-xs text-sidebar-muted hover:text-white">Business dashboard</Link>
            <Link href="/account" className="text-xs text-sidebar-muted hover:text-white">Profile</Link>
            <span className="hidden text-xs text-sidebar-muted sm:inline">{user.email}</span>
            <ThemePicker />
            <ThemeToggle />
            <form action={logoutAction}>
              <button type="submit" className="text-xs text-sidebar-muted hover:text-white">Sign out</button>
            </form>
          </div>
        </div>
        <AdminNav />
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
