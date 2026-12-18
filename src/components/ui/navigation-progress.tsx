"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type Status = "idle" | "loading" | "done";

/**
 * Thin loading bar at the top of the screen during page navigation.
 * It starts when the user follows an internal link or uses back/forward,
 * and finishes when the new route renders. It stays off when the user
 * asks for less motion.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const [status, setStatus] = useState<Status>("idle");
  const first = useRef(true);
  const timer = useRef<number | null>(null);
  const statusRef = useRef<Status>("idle");

  const setBar = useCallback((next: Status) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const clearTimer = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };

  const start = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (statusRef.current === "loading") return;
    clearTimer();
    setBar("loading");
    // Safety reset if the navigation never lands.
    timer.current = window.setTimeout(() => setBar("idle"), 6000);
  }, [setBar]);

  const finish = useCallback(() => {
    if (statusRef.current !== "loading") return;
    clearTimer();
    setBar("done");
    timer.current = window.setTimeout(() => setBar("idle"), 400);
  }, [setBar]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      start();
    };

    const onPop = () => start();

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      clearTimer();
    };
  }, [start]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    finish();
  }, [pathname, finish]);

  if (status === "idle") return null;

  return (
    <div className={`page-progress${status === "done" ? " page-progress-done" : ""}`} aria-hidden="true">
      <span className="page-progress-bar" />
    </div>
  );
}
