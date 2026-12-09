"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Counts a number up when it first appears, then to each new value.
 * Reduced motion gets the final number at once.
 */
export function CountUp({ value, duration = 300 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || target === 0) {
      setShown(target);
      from.current = target;
      return;
    }

    const start = performance.now();
    const begin = from.current;
    let frame = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(begin + (target - begin) * eased);
      setShown(next);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        from.current = target;
      }
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      from.current = target;
    };
  }, [value, duration]);

  return <>{shown.toLocaleString("en-US")}</>;
}
