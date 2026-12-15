"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Unhandled application error", error);
  }, [error]);

  return (
    <div className="route-fade flex min-h-screen items-center justify-center p-6">
      <div className="card-surface spotlight max-w-md rounded-2xl p-8 text-center" data-reveal data-spotlight>
        <p className="text-xs font-medium uppercase tracking-wide text-danger">Something went wrong</p>
        <h1 className="mt-2 text-2xl font-semibold">We could not complete that request</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your data was not changed. Try again — if the problem continues, open a support ticket with the reference below.
        </p>
        {error.digest ? <p className="mt-3 font-mono text-[11px] text-muted-foreground">Reference: {error.digest}</p> : null}
        <div className="mt-4 flex justify-center gap-2">
          <Button onClick={reset}>Try again</Button>
          <Button asChild variant="outline"><Link href="/dashboard">Dashboard</Link></Button>
        </div>
      </div>
    </div>
  );
}
