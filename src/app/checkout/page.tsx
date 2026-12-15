"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

type PaddleEvent = { name?: string; data?: unknown };

declare global {
  interface Window {
    Paddle?: {
      Initialize: (options: {
        token: string;
        eventCallback?: (event: PaddleEvent) => void;
      }) => void;
      Checkout: { open: (options: { transactionId: string }) => void };
    };
  }
}

const PADDLE_JS = "https://cdn.paddle.com/paddle/v2/paddle.js";

/**
 * Paddle's default payment link appends the transaction id as `?_ptxn=`.
 * This page has to exist on the approved domain so that link can open a
 * checkout — otherwise buyers land here with a parameter nothing reads.
 */
export default function CheckoutPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
    const transactionId = new URLSearchParams(window.location.search).get("_ptxn");

    if (!token) {
      setError("Card payments are not configured on this deployment yet.");
      return;
    }
    if (!transactionId) {
      setError("This checkout link is incomplete. Please start again from the pricing page.");
      return;
    }

    let cancelled = false;

    const open = () => {
      if (cancelled) return;
      if (!window.Paddle) {
        setError("Could not load the secure checkout. Check your connection and refresh.");
        return;
      }
      try {
        window.Paddle.Initialize({
          token,
          eventCallback: (event) => {
            if (event?.name === "checkout.completed") {
              window.location.href = "/billing?checkout=complete";
            }
          },
        });
        window.Paddle.Checkout.open({ transactionId });
      } catch {
        setError("Could not open the secure checkout. Please refresh and try again.");
      }
    };

    if (window.Paddle) {
      open();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PADDLE_JS}"]`);
    if (existing) {
      existing.addEventListener("load", open);
      return () => {
        cancelled = true;
        existing.removeEventListener("load", open);
      };
    }

    const script = document.createElement("script");
    script.src = PADDLE_JS;
    script.async = true;
    script.addEventListener("load", open);
    script.addEventListener("error", () =>
      setError("Could not load the secure checkout. Check your connection and refresh."),
    );
    document.body.appendChild(script);

    return () => {
      cancelled = true;
      script.removeEventListener("load", open);
    };
  }, []);

  return (
    <main className="route-fade flex min-h-screen items-center justify-center px-4 py-16">
      <div className="card-surface spotlight w-full max-w-md p-8 text-center" data-reveal data-spotlight>
        {error ? (
          <>
            <h1 className="text-lg font-semibold">Checkout unavailable</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{error}</p>
            <p className="mt-6 text-sm">
              <Link href="/pricing" className="text-primary hover:underline">
                Back to pricing
              </Link>
            </p>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
            <h1 className="mt-4 text-lg font-semibold">Opening secure checkout</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Payments are handled by Paddle. You will be returned here once your purchase is complete.
            </p>
            <noscript>
              <p className="mt-4 text-sm text-muted-foreground">
                JavaScript is required to complete checkout.
              </p>
            </noscript>
          </>
        )}
      </div>
    </main>
  );
}
