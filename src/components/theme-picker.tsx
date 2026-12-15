"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyAccent, runThemeTransition } from "@/lib/theme-transition";

/** The colour themes. The id is written to data-accent on <html> and to localStorage. */
export const THEMES = [
  { id: "emerald", name: "Emerald", swatch: "#10b981" },
  { id: "indigo", name: "Indigo", swatch: "#6366f1" },
  { id: "ocean", name: "Ocean", swatch: "#06b6d4" },
  { id: "rose", name: "Rose", swatch: "#f43f5e" },
  { id: "violet", name: "Violet", swatch: "#8b5cf6" },
] as const;

const STORAGE_KEY = "sp-accent";

export function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [accent, setAccent] = useState("emerald");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const id = saved && THEMES.some((theme) => theme.id === saved) ? saved : "emerald";
    setAccent(id);
    document.documentElement.setAttribute("data-accent", id);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(id: string, event: React.MouseEvent<HTMLButtonElement>) {
    if (id === accent) {
      setOpen(false);
      return;
    }
    const swatch = event.currentTarget;
    runThemeTransition(() => {
      applyAccent(id);
      setAccent(id);
      setOpen(false);
    }, swatch);
  }

  return (
    <div className="relative" ref={box}>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen((value) => !value)}
        aria-label="Change colour theme"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Colour theme"
      >
        <Palette className="h-4 w-4" />
      </Button>

      {open ? (
        <div role="menu" aria-label="Colour theme" className="pop-scale absolute right-0 top-11 z-50 w-48 rounded-xl border border-border p-1.5">
          <p className="px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Colour theme</p>
          {THEMES.map((theme) => (
            <button
              key={theme.id}
              type="button"
              role="menuitemradio"
              aria-checked={accent === theme.id}
              onClick={(event) => choose(theme.id, event)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-muted"
            >
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                style={{ background: theme.swatch }}
                aria-hidden
              />
              <span className="flex-1 text-left">{theme.name}</span>
              {accent === theme.id ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
