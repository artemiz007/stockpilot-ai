import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { sqlOne } from "@/lib/db";
import { acceptInviteAction } from "@/app/actions/team";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/feedback";
import { BrandMark } from "@/components/brand-logo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Accept invitation" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await getCurrentUser();
  const invite = await sqlOne<any>(
    `select i.*, b.name as business_name, b.status as business_status from invites i join businesses b on b.id=i.business_id where i.token=$1`,
    [token],
  );

  if (!invite) {
    return (
      <Shell>
        <Banner tone="danger">This invitation link is not valid. Ask the business owner to send a new invitation.</Banner>
        <Button asChild className="mt-4"><Link href="/login">Go to sign in</Link></Button>
      </Shell>
    );
  }

  if (!user) {
    redirect(`/login?next=/invite/${token}`);
  }

  return (
    <Shell>
      <h1 className="text-xl font-semibold">Join {invite.business_name}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        You have been invited as <span className="font-medium text-foreground">{invite.role}</span> using {invite.email}.
        You are signed in as {user.email}.
      </p>
      <div className="mt-5 space-y-3">
        {user.email.toLowerCase() !== invite.email.toLowerCase() ? (
          <Banner tone="warning">
            This invitation is for {invite.email}. Sign out and sign in with that address, or ask the owner to invite {user.email} instead.
          </Banner>
        ) : null}
        {invite.status !== "pending" ? (
          <Banner tone="warning">This invitation has already been {invite.status}.</Banner>
        ) : null}
        <form
          action={async () => {
            "use server";
            await acceptInviteAction(token);
          }}
        >
          <Button type="submit" disabled={invite.status !== "pending" || user.email.toLowerCase() !== invite.email.toLowerCase()}>
            Accept invitation
          </Button>
        </form>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="card-surface w-full max-w-md p-8">
        <Link href="/" className="mb-6 flex items-center gap-2 text-sm font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BrandMark className="h-[18px] w-[18px]" />
          </span>
          StockPilot AI
        </Link>
        {children}
      </div>
    </div>
  );
}
