import { userList } from "@/lib/admin-queries";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR, EmptyState } from "@/components/ui/table";
import {
  CreateSuperAdminForm,
  DeleteUserForm,
  ResetPasswordForm,
  SuperAdminToggleForm,
  SuspendUserForm,
} from "@/components/admin/user-forms";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Admin · Users" };
export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const [users, me] = await Promise.all([userList(), getCurrentUser()]);
  const admins = users.filter((u) => u.is_super_admin && !u.suspended_at).length;

  return (
    <div>
      <PageHeader
        title="Users"
        description="Create platform admins, reset a password, suspend a sign-in or delete a test account. Every action is written to the audit log."
      />

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="min-w-0">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>All accounts</CardTitle>
            <span className="text-[11px] text-muted-foreground">{users.length} shown · {admins} active super admin(s)</span>
          </CardHeader>
          <CardContent className="p-0">
            {users.length === 0 ? (
              <EmptyState title="No accounts yet" description="Accounts appear here after someone registers." />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>User</TH>
                    <TH>Access</TH>
                    <TH align="right">Workspaces</TH>
                    <TH>Last sign-in</TH>
                    <TH align="right">Actions</TH>
                  </TR>
                </THead>
                <TBody>
                  {users.map((u) => {
                    const isSelf = u.id === me?.id;
                    return (
                      <TR key={u.id}>
                        <TD>
                          <p className="text-xs font-medium">{u.full_name || "—"}</p>
                          <p className="text-[11px] text-muted-foreground">{u.email}</p>
                          <p className="text-[10px] text-muted-foreground">Joined {formatDate(u.created_at)}</p>
                        </TD>
                        <TD>
                          <div className="flex flex-wrap gap-1">
                            {u.is_super_admin ? <Badge tone="warning">super admin</Badge> : <Badge tone="muted">user</Badge>}
                            {u.suspended_at ? <Badge tone="danger">suspended</Badge> : null}
                            {u.email_verified_at ? null : <Badge tone="muted">unverified</Badge>}
                          </div>
                        </TD>
                        <TD align="right" className="text-xs tabular-nums">{u.workspaces}</TD>
                        <TD className="text-xs text-muted-foreground">
                          {u.last_login_at ? formatDate(u.last_login_at) : "never"}
                        </TD>
                        <TD align="right">
                          <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                            {isSelf ? (
                              <span className="text-[11px] text-muted-foreground">you</span>
                            ) : (
                              <>
                                <SuperAdminToggleForm userId={u.id} isSuperAdmin={u.is_super_admin} />
                                <SuspendUserForm userId={u.id} suspended={Boolean(u.suspended_at)} />
                                <ResetPasswordForm userId={u.id} />
                                <DeleteUserForm userId={u.id} email={u.email} />
                              </>
                            )}
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader><CardTitle>Create a super admin</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <CreateSuperAdminForm />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              A super admin sees every workspace and this console. Use a real mailbox: password resets go to that email.
            </p>
          </CardContent>
        </Card>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        Suspend blocks sign-in and ends open sessions at once, but keeps all data. Delete removes the account and closes
        workspaces that have no other owner; use it for test accounts only.
      </p>
    </div>
  );
}
