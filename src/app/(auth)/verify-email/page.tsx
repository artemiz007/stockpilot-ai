import Link from "next/link";
import { verifyEmailAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/feedback";

export const metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const result = token ? await verifyEmailAction(token) : { ok: false };

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{result.ok ? "Email verified" : "Verification link"}</h1>
      <div className="mt-4">
        {result.ok ? (
          <Banner tone="success">Your email address is confirmed. You can continue to your dashboard.</Banner>
        ) : (
          <Banner tone="warning">
            This verification link is invalid or has already been used. Sign in and request a new link from Settings.
          </Banner>
        )}
      </div>
      <div className="mt-6 flex gap-2">
        <Button asChild>
          <Link href="/dashboard">Go to dashboard</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    </div>
  );
}
