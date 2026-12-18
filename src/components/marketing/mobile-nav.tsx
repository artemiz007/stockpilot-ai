"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { isActivePath } from "@/lib/navigation";
import { Menu, X } from "lucide-react";

export type MobileNavItem = { href: string; label: string };

/**
 * The public header hides its links on small screens, so phones get this menu.
 * Without it a phone visitor cannot reach Features, Pricing or Sign in.
 */
export function MobileNav({ items, signedIn }: { items: MobileNavItem[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Escape closes the menu, like any other popup.
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="site-mobile-menu"
        className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
      </button>

      {open ? (
        <div
          id="site-mobile-menu"
          className="pop-scale absolute inset-x-0 top-16 border-b border-border bg-background p-3 shadow-lg"
        >
          <nav className="flex flex-col gap-1" aria-label="Menu">
            {items.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-2 text-sm transition-colors hover:translate-x-0.5 hover:bg-muted ${
                    active ? "bg-muted font-medium text-foreground" : "text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href={signedIn ? "/dashboard" : "/login"}
              onClick={() => setOpen(false)}
              className="mt-1 rounded-md px-3 py-2 text-sm font-medium text-primary transition-colors hover:translate-x-0.5 hover:bg-muted"
            >
              {signedIn ? "Open dashboard" : "Sign in"}
            </Link>
            {signedIn ? null : (
              <Link
                href="/register"
                onClick={() => setOpen(false)}
                className="mt-1 inline-flex items-center justify-center rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                Start free trial
              </Link>
            )}
          </nav>
        </div>
      ) : null}
    </div>
  );
}
