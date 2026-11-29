import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/auth-forms";
import { Banner } from "@/components/ui/feedback";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; changed?: string; error?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(params.next?.startsWith("/") ? params.next : "/dashboard");

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-sm text-muted-foreground">Sign in to your inventory workspace.</p>

      <div className="mt-6 space-y-3">
        {params.reset ? <Banner tone="success">Password updated. Sign in with your new password.</Banner> : null}
        {params.changed ? <Banner tone="success">Password changed. Sign in again to continue.</Banner> : null}
        {params.error === "verify" ? <Banner tone="warning">Verify your email to unlock all features.</Banner> : null}
      </div>

      <div className="mt-4">
        <LoginForm next={params.next} />
      </div>

      <p className="mt-6 text-sm text-muted-foreground">
        New to StockPilot AI?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
