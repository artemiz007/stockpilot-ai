"use client";

import { useActionState } from "react";
import { createTicketAction } from "@/app/actions/support";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export function TicketForm() {
  const [state, action] = useActionState(createTicketAction, null);
  return (
    <form action={action} className="form-scroll space-y-3">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      <Field label="Subject">
        <Input name="subject" required placeholder="Cannot import my CSV" maxLength={140} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <Select name="category" defaultValue="general">
            <option value="general">General</option>
            <option value="inventory">Inventory</option>
            <option value="billing">Billing</option>
            <option value="technical">Technical</option>
            <option value="ai">AI assistant</option>
          </Select>
        </Field>
        <Field label="Priority">
          <Select name="priority" defaultValue="normal">
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
        </Field>
      </div>
      <Field label="What happened?">
        <Textarea name="message" rows={5} required minLength={10} placeholder="Include product names, error messages and what you expected." />
      </Field>
      <SubmitButton>Create ticket</SubmitButton>
      <p className="text-[10px] text-muted-foreground">
        The assistant replies immediately with a knowledge-base answer. Billing disputes, security issues and unresolved
        problems are escalated to a human.
      </p>
    </form>
  );
}
