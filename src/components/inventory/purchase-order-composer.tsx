"use client";

import { useActionState, useState } from "react";
import { createPurchaseOrderAction } from "@/app/actions/purchasing";
import { formatMoney } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export function PurchaseOrderComposer({
  items,
  currency,
  suppliers = [],
}: {
  items: { productId: string; name: string; unitCost: number; suggested: number }[];
  currency: string;
  suppliers?: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(createPurchaseOrderAction, null);
  const [quantities, setQuantities] = useState<Record<string, number>>(
    Object.fromEntries(items.map((i) => [i.productId, i.suggested])),
  );
  const total = items.reduce((sum, item) => sum + (quantities[item.productId] || 0) * item.unitCost, 0);

  return (
    <form action={action} className="form-scroll space-y-4">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok && state.message ? <Banner tone="success">{state.message}</Banner> : null}

      <div className="max-h-80 overflow-y-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted/80 backdrop-blur">
            <tr>
              <th className="px-3 py-2 text-left text-[11px] uppercase tracking-wide text-muted-foreground">Product</th>
              <th className="px-3 py-2 text-right text-[11px] uppercase tracking-wide text-muted-foreground">Suggested</th>
              <th className="w-24 px-3 py-2 text-right text-[11px] uppercase tracking-wide text-muted-foreground">Order</th>
              <th className="px-3 py-2 text-right text-[11px] uppercase tracking-wide text-muted-foreground">Cost</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => (
              <tr key={item.productId}>
                <td className="px-3 py-2">{item.name}</td>
                <td className="px-3 py-2 text-right text-xs text-muted-foreground">{item.suggested}</td>
                <td className="px-3 py-2">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    name={`qty_${item.productId}`}
                    value={quantities[item.productId] ?? 0}
                    onChange={(e) => setQuantities((q) => ({ ...q, [item.productId]: Number(e.target.value) }))}
                    className="h-8 w-full rounded-md border border-input bg-card px-2 text-right text-sm"
                  />
                </td>
                <td className="px-3 py-2 text-right text-xs tabular-nums">
                  {formatMoney((quantities[item.productId] || 0) * item.unitCost, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Supplier (optional)">
          <select name="supplierId" className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm">
            <option value="">Not specified</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Notes">
          <Input name="notes" placeholder="Deliver Thursday morning" />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          Estimated total: <span className="font-semibold">{formatMoney(total, currency)}</span>
          <span className="ml-2 text-[11px] text-muted-foreground">(based on purchase prices)</span>
        </p>
        <div className="flex gap-2">
          <Button type="reset" variant="ghost" onClick={() => setQuantities(Object.fromEntries(items.map((i) => [i.productId, i.suggested])))}>
            Reset
          </Button>
          <SubmitButton>Create draft order</SubmitButton>
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Creating a draft never spends money. The owner must approve it, and stock only changes when it is marked received.
      </p>
    </form>
  );
}
