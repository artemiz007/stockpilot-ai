"use client";

import { useActionState } from "react";
import { sendTestNotificationAction } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";

export function TestNotificationButton() {
  const [state, action] = useActionState(async (_prev: { ok?: boolean; message?: string } | null) => sendTestNotificationAction(), null);

  return (
    <div className="flex flex-col items-end gap-1">
      <form action={action}>
        <Button type="submit" size="sm" variant="outline">Send test</Button>
      </form>
      {state?.message ? <p className="max-w-xs text-right text-[10px] text-muted-foreground">{state.message}</p> : null}
    </div>
  );
}
