import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/app/actions/auth";

export const metadata = { title: "Account suspended" };

export default function SuspendedPage() {
  return (
    <div className="route-fade flex min-h-screen items-center justify-center p-6">
      <div className="card-surface spotlight hover-group max-w-md p-8 text-center" data-reveal data-spotlight>
        <div className="icon-tile mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-semibold">This workspace is suspended</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Access to this business account has been paused by the platform administrator. Your data is retained. Contact
          support@stockpilotai.trade from your registered email to resolve the issue.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button asChild variant="outline">
            <Link href="/">Back to site</Link>
          </Button>
          <form action={logoutAction}>
            <Button type="submit" variant="secondary">Sign out</Button>
          </form>
        </div>
      </div>
    </div>
  );
}
