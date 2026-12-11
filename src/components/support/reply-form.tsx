"use client";

import { useActionState } from "react";
import { replyToTicketAction } from "@/app/actions/support";
import { Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";

export function ReplyForm({ ticketId }: { ticketId: string }) {
  const [state, action] = useActionState(replyToTicketAction, null);
  return (
    <form action={action} className="form-scroll space-y-3">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok ? <Banner tone="success">{state.message}</Banner> : null}
      <input type="hidden" name="ticketId" value={ticketId} />
      <Textarea name="body" rows={4} required placeholder="Add details or answer the question…" />
      <div className="flex gap-2">
        <SubmitButton size="sm">Send reply</SubmitButton>
        <Button type="submit" name="close" value="true" size="sm" variant="outline">Reply & close</Button>
      </div>
    </form>
  );
}
