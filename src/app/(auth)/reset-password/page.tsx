import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { Banner } from "@/components/ui/feedback";

export const metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1 text-sm text-muted-foreground">Reset links are valid for one hour and can only be used once.</p>
      <div className="mt-6">
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <Banner tone="danger">
            This link is missing its token.{" "}
            <Link href="/forgot-password" className="underline">
              Request a new reset link
            </Link>
            .
          </Banner>
        )}
      </div>
    </div>
  );
}
