"use client";

import { useActionState, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { movementAction } from "@/app/actions/inventory";
import { MOVEMENT_LABELS, type MovementType } from "@/lib/domain";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

const TYPES: MovementType[] = ["received", "sold", "issued", "damaged", "expired", "return", "adjustment"];

export function QuickMovementForm({
  products,
  defaultProductId,
}: {
  products: { id: string; name: string; unit: string; trackExpiry: boolean; quantity: number }[];
  defaultProductId?: string;
}) {
  const [state, action] = useActionState(movementAction, null);
  const [productId, setProductId] = useState(defaultProductId || products[0]?.id || "");
  const [type, setType] = useState<MovementType>("received");
  const router = useRouter();
  const product = useMemo(() => products.find((p) => p.id === productId), [products, productId]);
  const inbound = type === "received" || type === "return";

  if (products.length === 0) {
    return <p className="text-xs text-muted-foreground">Add a product first — movements must be attached to a product.</p>;
  }

  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={() => {
        setTimeout(() => router.refresh(), 400);
      }}
    >
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok && state.message ? <Banner tone="success">{state.message}</Banner> : null}

      <Field label="Product">
        <Select name="productId" value={productId} onChange={(e) => setProductId(e.target.value)}>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.quantity} {p.unit})</option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type">
          <Select name="type" value={type} onChange={(e) => setType(e.target.value as MovementType)}>
            {TYPES.map((t) => (
              <option key={t} value={t}>{MOVEMENT_LABELS[t]}</option>
            ))}
          </Select>
        </Field>
        <Field label={type === "adjustment" ? "Qty (±)" : "Quantity"}>
          <Input name="quantity" type="number" step="0.001" required defaultValue={1} />
        </Field>
      </div>

      {inbound && product?.trackExpiry ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Batch number">
            <Input name="batchNumber" placeholder="B-2411" />
          </Field>
          <Field label="Expiry date">
            <Input name="expiryDate" type="date" />
          </Field>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Reference">
          <Input name="reference" placeholder="GRN-1042" />
        </Field>
        <Field label="Unit cost">
          <Input name="unitCost" type="number" step="0.01" min="0" placeholder="optional" />
        </Field>
      </div>
      <Field label="Notes">
        <Textarea name="notes" rows={2} placeholder="Optional" />
      </Field>
      <SubmitButton className="w-full">Record movement</SubmitButton>
      <p className="text-[11px] text-muted-foreground">
        Outbound movements consume batches nearest expiry first. Need a specific batch? Open the product page.
      </p>
    </form>
  );
}
