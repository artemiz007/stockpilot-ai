"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isConsolePath } from "@/lib/console-paths";

/** Keeps page-level chrome flags in sync when the user moves between pages without a full reload. */
export function RouteChrome() {
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.setAttribute("data-console", isConsolePath(pathname) ? "true" : "false");
  }, [pathname]);

  return null;
}
