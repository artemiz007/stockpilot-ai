"use client";

import { useEffect } from "react";

/**
 * A short glow where the pointer lands, on buttons and links.
 *
 * It is one listener for the whole page, it never blocks a click, and it does
 * nothing when the user asks for less motion.
 */
export function ClickRipple() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      const host = target?.closest<HTMLElement>('button, a, [role="button"], [data-ripple]');
      if (!host || host.hasAttribute("disabled") || host.dataset.noRipple === "true") return;

      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const size = Math.max(rect.width, rect.height) * 1.8;
      const dot = document.createElement("span");
      dot.className = "ripple-dot";
      dot.setAttribute("aria-hidden", "true");
      dot.style.width = `${size}px`;
      dot.style.height = `${size}px`;
      dot.style.left = `${event.clientX - rect.left - size / 2}px`;
      dot.style.top = `${event.clientY - rect.top - size / 2}px`;

      host.classList.add("ripple-host");
      host.appendChild(dot);
      window.setTimeout(() => dot.remove(), 460);
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return null;
}
