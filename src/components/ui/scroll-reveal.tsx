"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Motion helpers for the whole page:
 * 1. [data-reveal] elements and every .card-surface fade and lift in as they
 *    scroll into view, with a small stagger between items that arrive together.
 * 2. [data-spotlight] cards and every .card-surface get a soft light that
 *    follows the pointer.
 *
 * The reveal uses the Web Animations API instead of adding classes, so it never
 * changes hydrated DOM attributes. Both helpers do nothing when the user asks
 * for less motion, and all content stays visible with JavaScript off.
 */
export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window) || typeof Element.prototype.animate !== "function") {
      return;
    }

    const seen = new WeakSet<HTMLElement>();

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        visible.forEach((entry, index) => {
          const el = entry.target as HTMLElement;
          observer.unobserve(el);
          el.animate(
            [
              { opacity: 0, transform: "translateY(18px) scale(0.985)" },
              { opacity: 1, transform: "none" },
            ],
            {
              duration: 560,
              delay: Math.min(index, 6) * 70,
              easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
              fill: "both",
            },
          );
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    const register = (el: HTMLElement) => {
      if (seen.has(el)) return;
      seen.add(el);
      if (el.matches(".card-surface, [data-reveal]")) observer.observe(el);
    };

    const selector = ".card-surface, [data-reveal], [data-spotlight]";
    const scan = (root: ParentNode) => {
      if (root instanceof HTMLElement && root.matches(selector)) register(root);
      root.querySelectorAll<HTMLElement>(selector).forEach(register);
    };

    scan(document);

    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node.nodeType === 1) scan(node as HTMLElement);
        });
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    let frame = 0;
    let target: HTMLElement | null = null;
    let x = 0;
    let y = 0;

    const paint = () => {
      frame = 0;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--spot-x", `${x - rect.left}px`);
      target.style.setProperty("--spot-y", `${y - rect.top}px`);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        ".card-surface, .spotlight, [data-spotlight]",
      ) ?? null;
      if (!target) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = window.requestAnimationFrame(paint);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
    };
  }, []);

  return null;
}
