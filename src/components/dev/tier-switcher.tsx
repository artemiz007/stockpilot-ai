"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Beaker, Loader2, X } from "lucide-react";
import { switchTestPlanAction } from "@/app/actions/dev";
import { cn } from "@/lib/utils";

type TierOption = { code: string; name: string };

/**
 * Hidden developer tool: a small floating button that opens tabs for every
 * paid tier and switches the workspace plan with no payment.
 */
export function TierSwitcher({ options, current }: { options: TierOption[]; current: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string>(current);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function choose(code: string) {
    if (pending || code === active) return;
    setError(null);
    setActive(code);
    startTransition(async () => {
      const data = new FormData();
      data.set("plan", code);
      const result = await switchTestPlanAction(data);
      if (result?.error) {
        setError(result.error);
        setActive(current);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="fixed bottom-20 right-4 z-50 print:hidden">
      {open ? (
        <div className="w-[280px] rounded-xl border border-border bg-card p-3 shadow-2xl">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold">Developer tier tester</p>
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Switch this workspace tier. No payment is taken and no invoice is created.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close developer tier tester"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div role="tablist" aria-label="Paid tiers" className="flex gap-1 rounded-lg border border-border p-0.5">
            {options.map((option) => {
              const selected = option.code === active;
              return (
                <button
                  key={option.code}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  disabled={pending}
                  onClick={() => choose(option.code)}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] transition-colors disabled:opacity-60",
                    selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {pending && selected ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                  {option.name}
                </button>
              );
            })}
          </div>

          {error ? <p className="mt-2 text-[10px] text-danger">{error}</p> : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="lift flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-lg hover:text-foreground"
          aria-label="Open developer tier tester"
          title="Developer tier tester"
        >
          <Beaker className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
