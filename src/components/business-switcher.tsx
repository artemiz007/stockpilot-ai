"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { switchBusinessAction } from "@/app/actions/business";
import { cn } from "@/lib/utils";

export type SwitchableBusiness = {
  id: string;
  name: string;
  role: "owner" | "staff";
};

export function BusinessSwitcher({
  businesses,
  currentId,
}: {
  businesses: SwitchableBusiness[];
  currentId: string;
}) {
  const current = businesses.find((b) => b.id === currentId) ?? businesses[0];
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // The action stores the new business on the session. Refresh afterwards so the
  // sidebar and the page read the new tenant (a same-page redirect would not).
  function switchTo(formData: FormData) {
    startTransition(async () => {
      await switchBusinessAction(formData);
      router.refresh();
    });
  }

  if (businesses.length <= 1) {
    return (
      <div>
        <p className="truncate text-xs font-medium text-white">{current?.name ?? "Your business"}</p>
        <Link
          href="/onboarding?new=1"
          className="mt-1 inline-flex items-center gap-1 text-[10px] text-sidebar-muted hover:text-white"
        >
          <Plus className="h-3 w-3" /> Add business
        </Link>
      </div>
    );
  }

  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-1 rounded-md text-xs font-medium text-white">
        <span className="truncate">{current?.name ?? "Your business"}</span>
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-sidebar-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-1.5 space-y-0.5 rounded-md border border-white/10 bg-white/[0.04] p-1">
        {businesses.map((business) => {
          const active = business.id === currentId;
          return (
            <form key={business.id} action={switchTo}>
              <input type="hidden" name="businessId" value={business.id} />
              <button
                type="submit"
                disabled={pending}
                className={cn(
                  "flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11px]",
                  active ? "text-white" : "text-sidebar-foreground/85 hover:bg-white/10 hover:text-white",
                )}
              >
                <span className="flex-1 truncate">{business.name}</span>
                {active ? (
                  <Check className="h-3 w-3 shrink-0 text-primary" />
                ) : (
                  <span className="text-[9px] uppercase tracking-wide text-sidebar-muted">{business.role}</span>
                )}
              </button>
            </form>
          );
        })}
        <Link
          href="/onboarding?new=1"
          className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-[11px] text-sidebar-foreground/85 hover:bg-white/10 hover:text-white"
        >
          <Plus className="h-3 w-3" /> Add business
        </Link>
      </div>
    </details>
  );
}
