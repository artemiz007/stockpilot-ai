"use client";

import { useActionState } from "react";
import { inviteMemberAction } from "@/app/actions/team";
import { Field, Input, Select } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export function InviteForm() {
  const [state, action] = useActionState(inviteMemberAction, null);
  return (
    <form action={action} className="form-scroll space-y-3">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok ? (
        <Banner tone="success">
          {state.message}
          {state.inviteLink ? (
            <span className="mt-2 block break-all font-mono text-[10px]">{state.inviteLink}</span>
          ) : null}
        </Banner>
      ) : null}
      <Field label="Email address">
        <Input name="email" type="email" required placeholder="staff@business.com" />
      </Field>
      <Field label="Role">
        <Select name="role" defaultValue="staff">
          <option value="staff">Staff — inventory and movements</option>
          <option value="owner">Owner — full access including billing</option>
        </Select>
      </Field>
      <SubmitButton className="w-full">Send invitation</SubmitButton>
    </form>
  );
}
