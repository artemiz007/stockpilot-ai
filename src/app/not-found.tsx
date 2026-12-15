import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="route-fade flex min-h-screen items-center justify-center p-6">
      <div className="card-surface spotlight max-w-md rounded-2xl p-8 text-center" data-reveal data-spotlight>
        <p className="text-shimmer text-xs font-semibold uppercase tracking-widest">404</p>
        <h1 className="mt-2 text-2xl font-semibold">That page does not exist</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The link may be out of date, or the record may have been archived. Head back to your dashboard to continue.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button asChild><Link href="/dashboard">Dashboard</Link></Button>
          <Button asChild variant="outline"><Link href="/">Home</Link></Button>
        </div>
      </div>
    </div>
  );
}
