import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listTeamMessages } from "@/lib/chat";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { TeamChat } from "@/components/chat/team-chat";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Team chat" };
export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const ctx = await requireBusiness();

  if (!ctx.entitlements.teamChat) {
    return (
      <div>
        <PageHeader title="Team chat" description="One room for everyone at your business." />
        <Card>
          <CardContent className="space-y-3 p-6 text-sm">
            <p className="text-muted-foreground">
              Team chat is included in the Professional and Enterprise plans. Your {ctx.entitlements.planName} plan does
              not include it. Upgrade in Billing to open one room for your whole team.
            </p>
            <Button asChild>
              <Link href="/billing">Compare plans</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [messages, members] = await Promise.all([
    listTeamMessages(ctx.business.id, { limit: 100 }),
    sql<any>(
      `select u.id, coalesce(nullif(u.full_name, ''), split_part(u.email, '@', 1)) as name, m.role
       from business_members m join users u on u.id=m.user_id
       where m.business_id=$1 order by m.role asc, name asc`,
      [ctx.business.id],
    ),
  ]);

  return (
    <div>
      <PageHeader
        title="Team chat"
        description={`One room for everyone at ${ctx.business.name}. Owners and staff share it, so the warehouse and the office see the same notes.`}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        <Card>
          <CardContent className="p-0">
            <TeamChat
              initial={messages}
              meId={ctx.user.id}
              roomName={ctx.business.name}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              In this room ({members.length})
            </p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {members.map((member: any) => (
                <li key={member.id} className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-semibold uppercase">
                    {String(member.name).slice(0, 2)}
                  </span>
                  <span className="flex-1 truncate">{member.name}</span>
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{member.role}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
              Messages are visible to this business only. New messages appear within a few seconds.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
