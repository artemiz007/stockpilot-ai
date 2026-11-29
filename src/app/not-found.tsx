import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-xs font-medium uppercase tracking-wide text-primary">404</p>
      <h1 className="text-2xl font-semibold">That page does not exist</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        The link may be out of date, or the record may have been archived. Head back to your dashboard to continue.
      </p>
      <div className="mt-2 flex gap-2">
        <Button asChild><Link href="/dashboard">Dashboard</Link></Button>
        <Button asChild variant="outline"><Link href="/">Home</Link></Button>
      </div>
    </div>
  );
}
