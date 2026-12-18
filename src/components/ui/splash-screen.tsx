"use client";

import { useEffect, useState } from "react";
import { BrandBadge } from "@/components/brand-logo";

/**
 * First-visit splash: the brand mark on the obsidian field with a short
 * loading line. It shows once per browser session and fades out by itself.
 * A head script sets .sp-splash-seen on repeat visits so it never flashes.
 */
export function SplashScreen() {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = sessionStorage.getItem("sp-splash-seen") === "1";
    if (seen || reduce) {
      document.documentElement.classList.add("sp-splash-seen");
      setGone(true);
      return;
    }

    // Mark the session only when the splash ends. In development React runs
    // this effect twice; an early mark would hide the splash at once.
    const leave = window.setTimeout(() => setLeaving(true), 3000);
    const remove = window.setTimeout(() => {
      sessionStorage.setItem("sp-splash-seen", "1");
      setGone(true);
    }, 3550);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(remove);
    };
  }, []);

  if (gone) return null;

  return (
    <div className={`splash-screen${leaving ? " splash-leave" : ""}`} role="status" aria-label="Loading StockPilot AI">
      <div className="splash-inner">
        <div className="splash-mark">
          <BrandBadge className="h-16 w-16" />
          <span className="splash-ring" aria-hidden="true" />
        </div>
        <p className="splash-name">
          StockPilot <span className="text-shimmer">AI</span>
        </p>
        <p className="splash-tag">Inventory · Expiry · Insight</p>
        <div className="splash-track" aria-hidden="true">
          <span className="splash-fill" />
        </div>
      </div>
    </div>
  );
}
