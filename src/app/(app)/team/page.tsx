import { requireBusiness } from "@/lib/auth";
import { sql } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR, EmptyState } from "@/components/ui/table";
import { InviteForm } from "@/components/team/invite-form";
import { removeMemberAction, revokeInviteAction, updateMemberRoleAction } from "@/app/actions/team";
import { Banner } from "@/components/ui/feedback";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Team" };
export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const ctx = await requireBusiness();
  if (ctx.membership.role !== "owner") {
    return <Banner tone="danger">Team management is restricted to the business owner.</Banner>;
  }

  const [members, invites] = await Promise.all([
    sql<any>(
      `select m.id, m.role, m.status, m.created_at, u.email, u.full_name, u.last_login_at
       from business_members m join users u on u.id=m.user_id
       where m.business_id=$1 order by m.role asc, m.created_at asc`,
      [ctx.business.id],
    ),
    sql<any>(
      `select id, email, role, status, expires_at, created_at from invites
       where business_id=$1 and status='pending' order by created_at desc`,
      [ctx.business.id],
    ),
  ]);

  return (
    <div>
      <PageHeader
        title="Team"
        description={`Owner and staff access for ${ctx.business.name}. Staff can record stock but never see billing or other businesses.`}
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Members</CardTitle>
              <span className="text-[11px] text-muted-foreground">
                {members.length} of {ctx.entitlements.staffLimit + 1} seats used
              </span>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <THead>
                  <TR>
                    <TH>Person</TH>
                    <TH>Role</TH>
                    <TH>Last sign-in</TH>
                    <TH align="right">Actions</TH>
                  </TR>
                </THead>
                <TBody>
                  {members.map((m) => (
                    <TR key={m.id}>
                      <TD>
                        <p className="font-medium">{m.full_name || m.email}</p>
                        <p className="text-[11px] text-muted-foreground">{m.email}</p>
                      </TD>
                      <TD>
                        <Badge tone={m.role === "owner" ? "default" : "muted"}>{m.role}</Badge>
                      </TD>
                      <TD className="text-xs text-muted-foreground">{m.last_login_at ? formatDate(m.last_login_at) : "never"}</TD>
                      <TD align="right">
                        <div className="flex items-center justify-end gap-1">
                          <form action={updateMemberRoleAction}>
                            <input type="hidden" name="memberId" value={m.id} />
                            <input type="hidden" name="role" value={m.role === "owner" ? "staff" : "owner"} />
                            <Button type="submit" size="sm" variant="ghost" disabled={m.id === ctx.membership.business_id}>
                              {m.role === "owner" ? "Make staff" : "Make owner"}
                            </Button>
                          </form>
                          {m.email !== ctx.user.email ? (
                            <form action={removeMemberAction}>
                              <input type="hidden" name="memberId" value={m.id} />
                              <Button type="submit" size="sm" variant="ghost" className="text-danger">Remove</Button>
                            </form>
                          ) : (
                            <span className="px-2 text-[11px] text-muted-foreground">you</span>
                          )}
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Pending invitations</CardTitle></CardHeader>
            <CardContent className="p-0">
              {invites.length === 0 ? (
                <EmptyState title="No pending invitations" description="Invite staff with the form on the right. Links expire after 7 days." />
              ) : (
                <Table>
                  <THead>
                    <TR><TH>Email</TH><TH>Role</TH><TH>Expires</TH><TH align="right">Action</TH></TR>
                  </THead>
                  <TBody>
                    {invites.map((invite) => (
                      <TR key={invite.id}>
                        <TD>{invite.email}</TD>
                        <TD><Badge tone="muted">{invite.role}</Badge></TD>
                        <TD className="text-xs text-muted-foreground">{formatDate(invite.expires_at)}</TD>
                        <TD align="right">
                          <form action={revokeInviteAction}>
                            <input type="hidden" name="id" value={invite.id} />
                            <Button type="submit" size="sm" variant="ghost">Revoke</Button>
                          </form>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader><CardTitle>Invite a team member</CardTitle></CardHeader>
            <CardContent>
              <InviteForm />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>What each role can do</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-xs leading-relaxed text-muted-foreground">
              <div>
                <p className="font-medium text-foreground">Owner</p>
                <p>Everything: products, movements, team, billing, reports, settings, purchase order approval.</p>
              </div>
              <div>
                <p className="font-medium text-foreground">Staff</p>
                <p>View inventory, record movements and add stock, view alerts and reports. No billing, no product deletion, no team management.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
