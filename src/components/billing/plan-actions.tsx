"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { cancelSubscriptionAction, checkoutAction, resumeSubscriptionAction } from "@/app/actions/billing";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/feedback";

export function PlanActions({
  planCode,
  current,
  planName,
  checkoutEnabled,
}: {
  planCode: string;
  current: boolean;
  planName: string;
  checkoutEnabled: boolean;
}) {
  const [interval, setInterval] = useState<"month" | "year">("month");
  const [state, action] = useActionState(checkoutAction, null);

  if (current) return <p className="text-[11px] text-muted-foreground">This is your current plan.</p>;

  // Checkout is not enabled on this deployment: offer the manual path instead of a button that would fail.
  if (!checkoutEnabled) {
    return (
      <div className="space-y-2">
        <Button asChild size="sm" variant="outline" className="w-full">
          <Link href="/contact">Request an invoice</Link>
        </Button>
        <p className="text-[11px] text-muted-foreground">
          Card checkout is not available on this deployment. Request an invoice and we send payment details; the plan is
          activated once the payment is confirmed.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      <div className="flex rounded-lg border border-border p-0.5 text-[11px]">
        {(["month", "year"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setInterval(option)}
            className={`flex-1 rounded-md px-2 py-1 transition-colors ${interval === option ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            {option === "month" ? "Monthly" : "Annual"}
          </button>
        ))}
      </div>
      <form action={action}>
        <input type="hidden" name="plan" value={planCode} />
        <input type="hidden" name="interval" value={interval} />
        <Button type="submit" size="sm" className="w-full">Switch to {planName}</Button>
      </form>
    </div>
  );
}

export function CancelButton({ mode }: { mode: "cancel" | "resume" }) {
  const [state, action] = useActionState(mode === "cancel" ? cancelSubscriptionAction : resumeSubscriptionAction, null);
  return (
    <div className="space-y-1">
      <form action={action}>
        <Button type="submit" size="sm" variant={mode === "cancel" ? "outline" : "default"}>
          {mode === "cancel" ? "Cancel subscription" : "Keep subscription"}
        </Button>
      </form>
      {state?.message ? <p className="text-[10px] text-muted-foreground">{state.message}</p> : null}
      {state?.error ? <p className="text-[10px] text-danger">{state.error}</p> : null}
    </div>
  );
}
