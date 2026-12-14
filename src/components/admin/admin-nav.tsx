"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/customers", label: "Workspaces" },
  { href: "/admin/quotes", label: "Plan quotes" },
  { href: "/admin/subscriptions", label: "Subscriptions" },
  { href: "/admin/revenue", label: "Revenue" },
  { href: "/admin/automation", label: "Scheduled jobs" },
  { href: "/admin/support", label: "Support" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="mx-auto flex w-full min-w-0 max-w-7xl gap-1 overflow-x-auto overscroll-x-contain px-4 pb-2 text-xs no-scrollbar">
      {ITEMS.map((item) => {
        const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "shrink-0 rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors",
              active ? "bg-white/10 text-white" : "text-sidebar-muted hover:bg-white/5 hover:text-white",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
