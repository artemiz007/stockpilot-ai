"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  BellRing,
  BookOpen,
  CalendarClock,
  CreditCard,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessagesSquare,
  PackageSearch,
  Plug,
  ScanBarcode,
  Settings,
  ShoppingCart,
  Shield,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { logoutAction } from "@/app/actions/auth";
import { cn, initials } from "@/lib/utils";
import { BrandBadge } from "@/components/brand-logo";
import { BusinessSwitcher, type SwitchableBusiness } from "@/components/business-switcher";
import { ThemePicker } from "@/components/theme-picker";
import { ThemeToggle } from "@/components/theme-toggle";

export type ShellProps = {
  businessName: string;
  businesses: SwitchableBusiness[];
  currentBusinessId: string;
  userName: string;
  userEmail: string;
  role: "owner" | "staff";
  isSuperAdmin: boolean;
  planName: string;
  teamChatEnabled: boolean;
  access: "full" | "read_only" | "none";
  trialDaysLeft: number | null;
  unread: number;
  lowStockCount: number;
  expiringCount: number;
  pendingApprovals: number;
  verified: boolean;
  children: React.ReactNode;
};

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: PackageSearch },
  { href: "/movements", label: "Stock movements", icon: ScanBarcode },
  { href: "/expiry", label: "Expiry dates", icon: CalendarClock, badgeKey: "expiring" as const },
  { href: "/low-stock", label: "Low stock", icon: BellRing, badgeKey: "low" as const },
  { href: "/automations", label: "Automations", icon: Zap },
  { href: "/chat", label: "Team chat", icon: MessagesSquare, teamChat: true },
  { href: "/purchase-orders", label: "Purchase orders", icon: ShoppingCart, badgeKey: "approvals" as const },
  { href: "/assistant", label: "AI assistant", icon: Sparkles },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/team", label: "Team", icon: Users, ownerOnly: true },
  { href: "/integrations", label: "Integrations", icon: Plug },
  { href: "/billing", label: "Billing", icon: CreditCard, ownerOnly: true },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/support", label: "Support", icon: LifeBuoy },
  { href: "/help", label: "Help center", icon: BookOpen },
];

const DESKTOP_QUERY = "(min-width: 1024px)";

export function AppShell(props: ShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // The drawer only exists on small screens. While it is open, lock the page
  // behind it: both the root and the body can be the scroller.
  // The lock breaks position: sticky, so close the drawer and drop the lock as
  // soon as the window is wide enough for the desktop sidebar.
  useEffect(() => {
    if (!open) return;

    const desktop = window.matchMedia(DESKTOP_QUERY);
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    if (desktop.matches) {
      setOpen(false);
      return;
    }

    const html = document.documentElement;
    const previousHtml = html.style.overflow;
    const previousBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    desktop.addEventListener("change", closeOnDesktop);

    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      html.style.overflow = previousHtml;
      document.body.style.overflow = previousBody;
    };
  }, [open]);

  const items = NAV.filter(
    (item) => (!item.ownerOnly || props.role === "owner") && (!("teamChat" in item) || props.teamChatEnabled),
  );

  const nav = (
    <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain px-3">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const badge =
          item.badgeKey === "low"
            ? props.lowStockCount
            : item.badgeKey === "expiring"
              ? props.expiringCount
              : item.badgeKey === "approvals"
                ? props.pendingApprovals
                : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            data-active={active}
            className={cn(
              "nav-pill flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm",
              active
                ? "bg-primary/15 font-medium text-primary"
                : "text-sidebar-foreground/75 hover:bg-white/[0.05] hover:text-white",
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 truncate">{item.label}</span>
            {badge > 0 ? (
              <span className="rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-semibold text-white">{badge}</span>
            ) : null}
          </Link>
        );
      })}
      {props.isSuperAdmin ? (
        <Link
          href="/admin"
          onClick={() => setOpen(false)}
          data-active={pathname.startsWith("/admin")}
          className={cn(
            "nav-pill mt-2 flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm",
            pathname.startsWith("/admin")
              ? "bg-primary/15 font-medium text-primary"
              : "text-sidebar-foreground/75 hover:bg-white/[0.05] hover:text-white",
          )}
        >
          <Shield className="h-4 w-4" />
          Super admin
        </Link>
      ) : null}
    </nav>
  );

  // onClose is set only for the mobile drawer, so the close button sits in the
  // logo row. That keeps the drawer content at the very top edge.
  const sidebarInner = (onClose?: () => void) => (
    <div className="glass-sidebar flex h-full flex-col py-4">
      <div className="mb-4 flex shrink-0 items-center gap-2 px-3">
        <Link href="/dashboard" onClick={onClose} className="flex min-w-0 flex-1 flex-col px-2">
          <span className="flex items-center gap-2.5 text-sm font-semibold text-white">
            <BrandBadge className="h-9 w-9" />
            <span className="font-display text-base tracking-tight">
              StockPilot <span className="text-primary">AI</span>
            </span>
          </span>
          <span className="mt-1 pl-[46px] font-mono text-[10px] uppercase tracking-widest text-sidebar-muted">
            Cold-Chain OS
          </span>
        </Link>
        {onClose ? (
          <button
            onClick={onClose}
            className="shrink-0 rounded-md p-1.5 text-sidebar-muted hover:bg-white/10 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="mx-3 mb-4 shrink-0 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
        <BusinessSwitcher businesses={props.businesses} currentId={props.currentBusinessId} />
        <div className="mt-1 flex items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wide text-sidebar-muted">{props.planName}</span>
          {props.access === "full" && props.trialDaysLeft !== null ? (
            <span className="rounded-full bg-primary/20 px-1.5 text-[10px] text-primary">trial · {props.trialDaysLeft}d</span>
          ) : props.access === "read_only" ? (
            <span className="rounded-full bg-warning/20 px-1.5 text-[10px] text-warning">read only</span>
          ) : null}
        </div>
      </div>

      {nav}

      <div className="mt-3 shrink-0 space-y-2 px-3">
        <Link href="/account" aria-label="Profile" className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[10px] font-semibold text-white">
            {initials(props.userName || props.userEmail)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium text-white">{props.userName || "Your profile"}</span>
            <span className="block truncate text-[10px] text-sidebar-muted">{props.role === "owner" ? "Owner" : "Staff"}</span>
          </span>
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs text-sidebar-foreground/80 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-border lg:block">{sidebarInner()}</aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="overlay-fade absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden />
          <div className="drawer-slide absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto overscroll-contain border-r border-border bg-sidebar shadow-xl">
            {sidebarInner(() => setOpen(false))}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col">
        <header className="glass-bar sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation">
            <Menu className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-semibold">{props.businessName}</p>
          </div>
          {props.lowStockCount + props.expiringCount > 0 ? (
            <Link href="/low-stock" className="hidden sm:block">
              <Badge tone="warning">
                <BellRing className="h-3 w-3" /> {props.lowStockCount + props.expiringCount} alerts
              </Badge>
            </Link>
          ) : null}
          {props.access === "read_only" ? (
            <Link href="/billing" className="hidden sm:block">
              <Badge tone="danger">Subscription inactive</Badge>
            </Link>
          ) : null}
          <div className="flex items-center gap-1">
            <ThemePicker />
            <ThemeToggle />
          </div>
        </header>

        {!props.verified ? (
          <div className="border-b border-warning/30 bg-warning-soft px-4 py-2 text-xs text-warning">
            Your email address is not verified yet. Open {"Your profile"} from the sidebar to resend the verification link.
          </div>
        ) : null}

        <main className="flex-1 px-4 py-5 md:px-6 md:py-6">{props.children}</main>
      </div>

    </div>
  );
}
