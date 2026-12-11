"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { movementAction } from "@/app/actions/inventory";
import { MOVEMENT_LABELS, type MovementType } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

const TYPES: MovementType[] = ["received", "sold", "issued", "damaged", "expired", "return", "adjustment"];

export function MovementForm({
  productId,
  productName,
  unit,
  batches,
  trackExpiry,
  defaultType = "received",
  suppliersHint,
}: {
  productId: string;
  productName: string;
  unit: string;
  batches: { id: string; batchNumber: string | null; quantity: number; expiryDate: string | null }[];
  trackExpiry: boolean;
  defaultType?: MovementType;
  suppliersHint?: string;
}) {
  const [state, action] = useActionState(movementAction, null);
  const [type, setType] = useState<MovementType>(defaultType);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  const inbound = type === "received" || type === "return";

  return (
    <form action={action} className="form-scroll space-y-4">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok && state.message ? <Banner tone="success">{state.message}</Banner> : null}
      <input type="hidden" name="productId" value={productId} />

      <p className="text-sm">
        <span className="font-medium">{productName}</span>
        <span className="text-muted-foreground"> · quantities in {unit}</span>
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Movement type">
          <Select name="type" value={type} onChange={(e) => setType(e.target.value as MovementType)}>
            {TYPES.map((t) => (
              <option key={t} value={t}>{MOVEMENT_LABELS[t]}</option>
            ))}
          </Select>
        </Field>
        <Field label={type === "adjustment" ? "Quantity (use minus to reduce)" : "Quantity"}>
          <Input name="quantity" type="number" step="0.001" required defaultValue={type === "sold" ? 1 : 1} />
        </Field>

        {!inbound ? (
          <Field label="Batch (optional)" hint="Leave empty to consume batches FIFO by expiry date.">
            <Select name="batchId" defaultValue="">
              <option value="">FIFO across batches</option>
              {batches
                .filter((b) => b.quantity > 0)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber || "default"} — {b.quantity} {unit}
                    {b.expiryDate ? ` · exp ${b.expiryDate}` : ""}
                  </option>
                ))}
            </Select>
          </Field>
        ) : null}

        {inbound && trackExpiry ? (
          <>
            <Field label="Batch number" hint="Reuse a batch number to add to an existing batch.">
              <Input name="batchNumber" placeholder="B-2411" />
            </Field>
            <Field label="Expiry date">
              <Input name="expiryDate" type="date" />
            </Field>
            <Field label="Manufactured on (optional)">
              <Input name="manufacturedOn" type="date" />
            </Field>
          </>
        ) : null}

        <Field label="Unit cost (optional)">
          <Input name="unitCost" type="number" step="0.01" min="0" placeholder="Defaults to purchase price" />
        </Field>
        <Field label="Reference">
          <Input name="reference" placeholder="GRN-1042 / order #" />
        </Field>
      </div>

      <Field label="Notes">
        <Textarea name="notes" rows={2} placeholder={suppliersHint || "Optional context for the ledger"} />
      </Field>

      <div className="flex items-center gap-2">
        <SubmitButton>Record movement</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => router.back()}>Cancel</Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Movements are immutable once saved. If you made a mistake, record a correcting adjustment instead of editing history.
      </p>
    </form>
  );
}
