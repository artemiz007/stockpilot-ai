"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createProductAction, updateProductAction } from "@/app/actions/inventory";
import { Button } from "@/components/ui/button";
import { LabelScanner } from "@/components/inventory/label-scanner";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export type ProductFormValues = {
  id?: string;
  name?: string;
  sku?: string;
  barcode?: string | null;
  categoryId?: string | null;
  description?: string | null;
  unit?: string;
  purchasePrice?: number;
  sellingPrice?: number;
  minStock?: number;
  maxStock?: number | null;
  supplierId?: string | null;
  storageLocation?: string | null;
  trackExpiry?: boolean;
  status?: string;
};

export function ProductForm({
  categories,
  suppliers,
  values,
  units = ["pcs", "kg", "g", "litre", "ml", "carton", "box", "pack", "bottle", "bag", "can", "tray"],
}: {
  categories: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  values?: ProductFormValues;
  units?: string[];
}) {
  const editing = Boolean(values?.id);
  const [state, action] = useActionState(editing ? updateProductAction : createProductAction, null);
  const [trackExpiry, setTrackExpiry] = useState(Boolean(values?.trackExpiry));
  const nameRef = useRef<HTMLInputElement>(null);
  const skuRef = useRef<HTMLInputElement>(null);
  const batchRef = useRef<HTMLInputElement>(null);
  const expiryRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function applyScan(r: { name: string | null; sku: string | null; batchNumber: string | null; expiryDate: string | null }) {
    if (r.name && nameRef.current) nameRef.current.value = r.name;
    if (r.sku && skuRef.current) skuRef.current.value = r.sku;
    if (r.batchNumber && batchRef.current) batchRef.current.value = r.batchNumber;
    if (r.expiryDate && expiryRef.current) expiryRef.current.value = r.expiryDate;
    if (r.expiryDate) setTrackExpiry(true);
  }

  useEffect(() => {
    if (state?.ok && state.redirectTo) router.push(state.redirectTo);
    if (state?.ok && editing) router.refresh();
  }, [state, editing, router]);

  return (
    <form action={action} className="form-scroll space-y-5">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok && state.message ? <Banner tone="success">{state.message}</Banner> : null}
      {editing ? <input type="hidden" name="id" value={values?.id} /> : null}

      <LabelScanner onApply={applyScan} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product name" className="sm:col-span-2">
          <Input ref={nameRef} name="name" required defaultValue={values?.name} placeholder="Fresh Milk 1L" />
        </Field>
        <Field label="SKU" hint="Unique within your business.">
          <Input ref={skuRef} name="sku" required defaultValue={values?.sku} placeholder="MILK-1L" />
        </Field>
        <Field label="Barcode (optional)">
          <Input name="barcode" defaultValue={values?.barcode ?? ""} placeholder="6291041500012" />
        </Field>
        <Field label="Category">
          <Select name="categoryId" defaultValue={values?.categoryId ?? ""}>
            <option value="">Uncategorised</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Unit of measurement">
          <Select name="unit" defaultValue={values?.unit ?? "pcs"}>
            {units.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </Select>
        </Field>
        <Field label="Purchase price">
          <Input name="purchasePrice" type="number" step="0.01" min="0" defaultValue={values?.purchasePrice ?? 0} />
        </Field>
        <Field label="Selling price">
          <Input name="sellingPrice" type="number" step="0.01" min="0" defaultValue={values?.sellingPrice ?? 0} />
        </Field>
        <Field label="Minimum stock level" hint="Crossing this raises a low-stock alert.">
          <Input name="minStock" type="number" step="0.001" min="0" defaultValue={values?.minStock ?? 0} />
        </Field>
        <Field label="Maximum stock level (optional)" hint="Used as the target for reorder suggestions.">
          <Input name="maxStock" type="number" step="0.001" min="0" defaultValue={values?.maxStock ?? ""} />
        </Field>
        <Field label="Supplier">
          <Select name="supplierId" defaultValue={values?.supplierId ?? ""}>
            <option value="">No supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Storage location">
          <Input name="storageLocation" defaultValue={values?.storageLocation ?? ""} placeholder="Chiller A" />
        </Field>
        <Field label="Status">
          <Select name="status" defaultValue={values?.status ?? "active"}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </Select>
        </Field>
        <Field label="Image URL (optional)">
          <Input name="imageUrl" type="url" placeholder="https://…" />
        </Field>
      </div>

      <Field label="Description (optional)">
        <Textarea name="description" defaultValue={values?.description ?? ""} rows={2} placeholder="Supplier notes, pack size, allergens…" />
      </Field>

      <div className="space-y-3 rounded-lg border border-border p-4">
        <Checkbox
          name="trackExpiry"
          label="Track expiry dates for this product"
          checked={trackExpiry}
          onChange={(e) => setTrackExpiry(e.target.checked)}
        />
        {trackExpiry ? (
          <p className="text-[11px] text-muted-foreground">
            Expiry alerts follow your schedule in Settings. Batches without an expiry date are never alerted on.
          </p>
        ) : null}

        {!editing ? (
          <div className="grid gap-4 border-t border-border pt-3 sm:grid-cols-3">
            <Field label="Opening quantity">
              <Input name="openingQuantity" type="number" step="0.001" min="0" defaultValue={0} />
            </Field>
            {trackExpiry ? (
              <>
                <Field label="Batch number">
                  <Input ref={batchRef} name="batchNumber" placeholder="B-2411" />
                </Field>
                <Field label="Expiry date">
                  <Input ref={expiryRef} name="expiryDate" type="date" />
                </Field>
              </>
            ) : null}
            <p className="text-[11px] text-muted-foreground sm:col-span-3">
              Opening stock is recorded as a “received” transaction attributed to you — never a silent quantity.
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <SubmitButton>{editing ? "Save changes" : "Create product"}</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => router.back()} disabled={false}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
