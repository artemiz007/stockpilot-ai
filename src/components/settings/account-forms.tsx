"use client";

import { useActionState } from "react";
import { changePasswordAction, resendVerificationAction, updateProfileAction } from "@/app/actions/auth";
import { Field, Input } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";

export function AccountForms({ fullName, email, verified }: { fullName: string; email: string; verified: boolean }) {
  const [profileState, profileAction] = useActionState(updateProfileAction, null);
  const [passwordState, passwordAction] = useActionState(changePasswordAction, null);
  const [verifyState, verifyAction] = useActionState(
    async (_prev: { ok?: boolean; error?: string } | null) => resendVerificationAction(),
    null,
  );

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <form action={profileAction} className="space-y-3">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium">Profile</p>
            <Badge tone={verified ? "success" : "warning"}>{verified ? "email verified" : "unverified email"}</Badge>
          </div>
          {profileState?.error ? <Banner tone="danger">{profileState.error}</Banner> : null}
          {profileState?.ok ? <Banner tone="success">Profile updated.</Banner> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name"><Input name="fullName" defaultValue={fullName} required /></Field>
            <Field label="Email"><Input value={email} disabled readOnly /></Field>
          </div>
          <SubmitButton size="sm" variant="outline">Save profile</SubmitButton>
        </form>
        {!verified ? (
          <form action={verifyAction} className="space-y-2">
            <SubmitButton size="sm" variant="ghost">Resend verification email</SubmitButton>
            {verifyState?.ok ? <Banner tone="info">A new verification link was sent, if email delivery is configured.</Banner> : null}
          </form>
        ) : null}
      </div>

      <form action={passwordAction} className="space-y-3 border-t border-border pt-4">
        <p className="text-sm font-medium">Change password</p>
        {passwordState?.error ? <Banner tone="danger">{passwordState.error}</Banner> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Current password"><Input name="current" type="password" required autoComplete="current-password" /></Field>
          <Field label="New password" hint="Minimum 8 characters."><Input name="next" type="password" required autoComplete="new-password" /></Field>
        </div>
        <SubmitButton size="sm" variant="outline">Update password</SubmitButton>
      </form>
    </div>
  );
}
