"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Unhandled application error", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-xs font-medium uppercase tracking-wide text-danger">Something went wrong</p>
      <h1 className="text-2xl font-semibold">We could not complete that request</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Your data was not changed. Try again — if the problem continues, open a support ticket with the reference below.
      </p>
      {error.digest ? <p className="font-mono text-[11px] text-muted-foreground">Reference: {error.digest}</p> : null}
      <div className="mt-2 flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline"><Link href="/dashboard">Dashboard</Link></Button>
      </div>
    </div>
  );
}
