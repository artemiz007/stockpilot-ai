"use client";

import { useActionState } from "react";
import {
  createSuperAdminAction,
  deleteUserAction,
  resetUserPasswordAction,
  setUserSuspendedAction,
  setUserSuperAdminAction,
} from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

const PASSWORD_CLASS = "mt-1 block rounded-md bg-card px-2 py-1 font-mono text-xs font-semibold text-foreground";

export function CreateSuperAdminForm() {
  const [state, action] = useActionState(createSuperAdminAction, null);
  const password = state?.saved?.password as string | null | undefined;
  return (
    <form action={action} className="space-y-3">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok ? (
        <Banner tone="success">
          {state.message}
          {password ? (
            <>
              <span className="mt-1 block">Temporary password, shown once:</span>
              <code className={PASSWORD_CLASS}>{password}</code>
            </>
          ) : null}
        </Banner>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Email"><Input name="email" type="email" required placeholder="you@example.com" /></Field>
        <Field label="Name"><Input name="fullName" placeholder="Platform Admin" /></Field>
      </div>
      <Field label="Password (optional)" hint="Leave empty to get a temporary password after you save.">
        <Input name="password" type="text" autoComplete="new-password" placeholder="At least 8 characters, a letter and a number" />
      </Field>
      <SubmitButton size="sm">Create super admin</SubmitButton>
    </form>
  );
}

export function SuperAdminToggleForm({ userId, isSuperAdmin }: { userId: string; isSuperAdmin: boolean }) {
  const [state, action] = useActionState(setUserSuperAdminAction, null);
  return (
    <form action={action} className="text-right">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="granted" value={isSuperAdmin ? "0" : "1"} />
      <SubmitButton size="sm" variant="ghost" className="h-7 text-[11px]">
        {isSuperAdmin ? "Revoke admin" : "Make super admin"}
      </SubmitButton>
      {state?.error ? <p className="text-[11px] text-danger">{state.error}</p> : null}
    </form>
  );
}

export function SuspendUserForm({ userId, suspended }: { userId: string; suspended: boolean }) {
  const [state, action] = useActionState(setUserSuspendedAction, null);
  return (
    <form action={action} className="text-right">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="suspended" value={suspended ? "0" : "1"} />
      <SubmitButton size="sm" variant="outline" className="h-7 text-[11px]">
        {suspended ? "Reactivate" : "Suspend"}
      </SubmitButton>
      {state?.error ? <p className="text-[11px] text-danger">{state.error}</p> : null}
    </form>
  );
}

export function ResetPasswordForm({ userId }: { userId: string }) {
  const [state, action] = useActionState(resetUserPasswordAction, null);
  const password = state?.saved?.password as string | null | undefined;
  return (
    <details className="text-xs">
      <summary className="cursor-pointer list-none text-[11px] text-primary hover:underline">Reset password</summary>
      <div className="mt-1 space-y-1">
        {state?.error ? <p className="text-[11px] text-danger">{state.error}</p> : null}
        {password ? (
          <div className="text-[11px] text-muted-foreground">
            New password, shown once:
            <code className={PASSWORD_CLASS}>{password}</code>
          </div>
        ) : null}
        <form action={action}>
          <input type="hidden" name="userId" value={userId} />
          <SubmitButton size="sm" variant="outline" className="h-7 text-xs">Make temporary password</SubmitButton>
        </form>
      </div>
    </details>
  );
}

export function DeleteUserForm({ userId, email }: { userId: string; email: string }) {
  const [state, action] = useActionState(deleteUserAction, null);
  return (
    <details className="text-xs">
      <summary className="cursor-pointer list-none text-[11px] text-danger hover:underline">Delete</summary>
      <div className="mt-1 space-y-1">
        {state?.error ? <p className="text-[11px] text-danger">{state.error}</p> : null}
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="userId" value={userId} />
          <Input
            name="confirm"
            placeholder="Type the email"
            required
            className="h-8 w-44 text-xs"
            aria-label={`Type ${email} to confirm deletion`}
          />
          <SubmitButton size="sm" variant="outline" className="h-8 text-xs">Delete account</SubmitButton>
        </form>
        <p className="text-[10px] text-muted-foreground">
          Workspaces with no other owner are closed. Data is kept, not erased.
        </p>
      </div>
    </details>
  );
}
