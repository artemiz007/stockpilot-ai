"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath } from "@/lib/navigation";

export type SiteNavItem = { href: string; label: string };

/** Desktop header links. The current page gets an accent line and full-strength text. */
export function SiteNav({ items }: { items: SiteNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
      {items.map((item) => {
        const active = isActivePath(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            data-active={active ? "true" : undefined}
            aria-current={active ? "page" : undefined}
            className={`site-link rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted hover:text-foreground ${
              active ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
