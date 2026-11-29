import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/auth-forms";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Create your account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const params = await searchParams;
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect("/dashboard");
  const plan = ["starter", "business", "professional"].includes(params.plan || "") ? params.plan : undefined;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Start your free trial</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        14 days, full access{plan ? ` to the ${plan} plan` : ""}. No card required.
      </p>
      <div className="mt-6">
        <RegisterForm plan={plan} />
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
