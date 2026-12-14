"use client";

import { useEffect } from "react";
import { Banner } from "@/components/ui/feedback";

/**
 * One-time "payment complete" banner, shown on the first view after the paid
 * welcome tour closes. The effect removes the `paid` flag from the address bar
 * without a server round trip, so the banner stays on this view but a refresh
 * or a bookmark does not show it again.
 */
export function PaymentCompleteBanner({ planName }: { planName: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("paid");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  return (
    <Banner tone="success" className="mb-4">
      Payment complete. Your {planName} plan is active and the invoice is below.
    </Banner>
  );
}
