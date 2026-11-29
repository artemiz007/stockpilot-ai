"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { sql, sqlOne, execute } from "@/lib/db";
import { movementSchema, productSchema, supplierSchema, parseForm } from "@/lib/validation";
import { recordMovement, acknowledgeAlert, resolveAlert, StockError, refreshLowStockAlert } from "@/lib/inventory";
import { parseCsv } from "@/lib/domain";
import { audit } from "@/lib/audit";

type Result = { error?: string; ok?: boolean; message?: string; redirectTo?: string };

function requireWriteAccess(ctx: Awaited<ReturnType<typeof requireBusiness>>): string | null {
  if (ctx.entitlements.access !== "full") {
    return "Your subscription is not active. Open Billing to choose a plan — your data stays readable.";
  }
  return null;
}

function requireOwnerRole(ctx: Awaited<ReturnType<typeof requireBusiness>>, action: string): string | null {
  if (ctx.membership.role !== "owner") return `Only the business owner can ${action}.`;
  return null;
}

export async function createProductAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  const write = requireWriteAccess(ctx);
  if (write) return { error: write };
  const owner = requireOwnerRole(ctx, "manage the product catalogue");
  if (owner) return { error: owner };

  const parsed = parseForm(productSchema, Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error };
  const data = parsed.data;

  const count = await sqlOne<{ count: string }>(
    `select count(*)::text as count from products where business_id=$1 and deleted_at is null`,
    [ctx.business.id],
  );
  if (Number(count?.count ?? 0) >= ctx.entitlements.productLimit) {
    return { error: `Your ${ctx.entitlements.planName} plan includes ${ctx.entitlements.productLimit} products. Upgrade in Billing to add more.` };
  }

  const clash = await sqlOne(`select id from products where business_id=$1 and lower(sku)=lower($2) and deleted_at is null`, [
    ctx.business.id,
    data.sku,
  ]);
  if (clash) return { error: `SKU ${data.sku} is already used by another product.` };

  const product = await sqlOne<{ id: string }>(
    `insert into products (business_id, name, sku, barcode, category_id, description, unit, purchase_price, selling_price,
        min_stock, max_stock, supplier_id, storage_location, track_expiry, image_url, status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) returning id`,
    [
      ctx.business.id,
      data.name,
      data.sku,
      data.barcode || null,
      data.categoryId || null,
      data.description || null,
      data.unit,
      data.purchasePrice,
      data.sellingPrice,
      data.minStock,
      data.maxStock ?? null,
      data.supplierId || null,
      data.storageLocation || null,
      data.trackExpiry,
      data.imageUrl || null,
      data.status,
    ],
  );
  if (!product) return { error: "Could not create the product." };

  const openingQty = Number(formData.get("openingQuantity") || 0);
  const expiryDate = String(formData.get("expiryDate") || "");
  const batchNumber = String(formData.get("batchNumber") || "");
  if (openingQty > 0) {
    await recordMovement({
      businessId: ctx.business.id,
      userId: ctx.user.id,
      productId: product.id,
      type: "received",
      quantity: openingQty,
      unitCost: data.purchasePrice,
      batchNumber: batchNumber || null,
      expiryDate: data.trackExpiry && expiryDate ? expiryDate : null,
      reference: "OPENING",
      notes: "Opening stock on product creation",
    });
  }

  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "product.created",
    entity: "product",
    entityId: product.id,
    metadata: { name: data.name, sku: data.sku },
  });
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { ok: true, redirectTo: `/inventory/${product.id}` };
}

export async function updateProductAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  const write = requireWriteAccess(ctx);
  if (write) return { error: write };
  const owner = requireOwnerRole(ctx, "edit products");
  if (owner) return { error: owner };

  const id = String(formData.get("id") || "");
  const parsed = parseForm(productSchema, Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error };
  const data = parsed.data;

  const existing = await sqlOne(`select id from products where id=$1 and business_id=$2 and deleted_at is null`, [id, ctx.business.id]);
  if (!existing) return { error: "Product not found" };

  const clash = await sqlOne(
    `select id from products where business_id=$1 and lower(sku)=lower($2) and id <> $3 and deleted_at is null`,
    [ctx.business.id, data.sku, id],
  );
  if (clash) return { error: `SKU ${data.sku} is already used by another product.` };

  await execute(
    `update products set name=$3, sku=$4, barcode=$5, category_id=$6, description=$7, unit=$8, purchase_price=$9,
        selling_price=$10, min_stock=$11, max_stock=$12, supplier_id=$13, storage_location=$14, track_expiry=$15,
        image_url=$16, status=$17, updated_at=now()
     where id=$1 and business_id=$2`,
    [
      id,
      ctx.business.id,
      data.name,
      data.sku,
      data.barcode || null,
      data.categoryId || null,
      data.description || null,
      data.unit,
      data.purchasePrice,
      data.sellingPrice,
      data.minStock,
      data.maxStock ?? null,
      data.supplierId || null,
      data.storageLocation || null,
      data.trackExpiry,
      data.imageUrl || null,
      data.status,
    ],
  );

  await refreshLowStockAlert(ctx.business.id, id);
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "product.updated",
    entity: "product",
    entityId: id,
  });
  revalidatePath(`/inventory/${id}`);
  revalidatePath("/inventory");
  return { ok: true, message: "Product updated" };
}

export async function archiveProductAction(formData: FormData): Promise<void> {
  const ctx = await requireBusiness();
  if (ctx.membership.role !== "owner") redirect("/inventory?error=owner_only");
  const id = String(formData.get("id") || "");
  await execute(
    `update products set deleted_at=now(), status='archived', updated_at=now() where id=$1 and business_id=$2`,
    [id, ctx.business.id],
  );
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "product.archived",
    entity: "product",
    entityId: id,
  });
  revalidatePath("/inventory");
  redirect("/inventory?archived=1");
}

export async function movementAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  const write = requireWriteAccess(ctx);
  if (write) return { error: write };

  const parsed = parseForm(movementSchema, Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error };
  const data = parsed.data;

  try {
    const result = await recordMovement({
      businessId: ctx.business.id,
      userId: ctx.user.id,
      productId: data.productId,
      type: data.type,
      quantity: data.quantity,
      unitCost: data.unitCost,
      batchId: data.batchId || null,
      batchNumber: data.batchNumber || null,
      expiryDate: data.expiryDate || null,
      manufacturedOn: data.manufacturedOn || null,
      reference: data.reference || null,
      notes: data.notes || null,
    });

    await audit({
      businessId: ctx.business.id,
      actorId: ctx.user.id,
      actorEmail: ctx.user.email,
      action: `stock.${data.type}`,
      entity: "product",
      entityId: data.productId,
      metadata: { quantity: data.quantity, transactions: result.transactionIds.length, newQuantity: result.newQuantity },
    });

    revalidatePath("/inventory");
    revalidatePath(`/inventory/${data.productId}`);
    revalidatePath("/movements");
    revalidatePath("/dashboard");
    revalidatePath("/low-stock");

    return {
      ok: true,
      message: `Movement recorded. New quantity: ${result.newQuantity}.${result.lowStock ? " This product is now below its minimum level." : ""}`,
    };
  } catch (error: any) {
    if (error instanceof StockError) return { error: error.message };
    console.error("movement failed", error);
    return { error: "Could not record the movement. Please try again." };
  }
}

export async function createCategoryAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2) return { error: "Category name is too short" };
  await execute(`insert into product_categories (business_id, name) values ($1,$2) on conflict do nothing`, [ctx.business.id, name]);
  revalidatePath("/inventory");
  return { ok: true, message: "Category added" };
}

export async function createSupplierAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  const owner = requireOwnerRole(ctx, "manage suppliers");
  if (owner) return { error: owner };
  const parsed = parseForm(supplierSchema, Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error };
  const data = parsed.data;
  await execute(
    `insert into suppliers (business_id, name, contact_name, email, phone, lead_time_days, notes)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [ctx.business.id, data.name, data.contactName || null, data.email || null, data.phone || null, data.leadTimeDays, data.notes || null],
  );
  revalidatePath("/inventory");
  revalidatePath("/settings");
  return { ok: true, message: "Supplier added" };
}

/* --------------------------------------------------------------- importing */

const HEADER_ALIASES: Record<string, string> = {
  name: "name",
  "product name": "name",
  sku: "sku",
  barcode: "barcode",
  category: "category",
  unit: "unit",
  "unit of measurement": "unit",
  purchase_price: "purchase_price",
  "purchase price": "purchase_price",
  cost: "purchase_price",
  selling_price: "selling_price",
  "selling price": "selling_price",
  price: "selling_price",
  quantity: "quantity",
  qty: "quantity",
  stock: "quantity",
  min_stock: "min_stock",
  "minimum stock": "min_stock",
  min: "min_stock",
  max_stock: "max_stock",
  "maximum stock": "max_stock",
  supplier: "supplier",
  location: "location",
  storage_location: "location",
  track_expiry: "track_expiry",
  expiry_date: "expiry_date",
  "expiry date": "expiry_date",
  batch_number: "batch_number",
  batch: "batch_number",
};

export async function importProductsAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  const write = requireWriteAccess(ctx);
  if (write) return { error: write };
  const owner = requireOwnerRole(ctx, "import products");
  if (owner) return { error: owner };

  const file = formData.get("file");
  let text = String(formData.get("csv") || "");
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000) return { error: "File is larger than 2 MB. Split it into smaller imports." };
    if (!/\.(csv|txt)$/i.test(file.name)) {
      return { error: "Please upload a .csv file (Excel: File → Save as → CSV UTF-8)." };
    }
    text = await file.text();
  }
  if (!text.trim()) return { error: "Paste CSV content or choose a file first." };

  const rows = parseCsv(text);
  if (rows.length < 2) return { error: "The file needs a header row and at least one product row." };

  const header = rows[0].map((h) => HEADER_ALIASES[h.trim().toLowerCase()] || h.trim().toLowerCase());
  if (!header.includes("name") || !header.includes("sku")) {
    return { error: "Missing required columns: name and sku. Download the template for the exact format." };
  }

  const mode = String(formData.get("mode") || "merge"); // merge | stock_only
  let created = 0;
  let updated = 0;
  let failed = 0;
  const errors: string[] = [];

  const existingCount = await sqlOne<{ count: string }>(
    `select count(*)::text as count from products where business_id=$1 and deleted_at is null`,
    [ctx.business.id],
  );
  let used = Number(existingCount?.count ?? 0);

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const record: Record<string, string> = {};
    header.forEach((key, i) => {
      record[key] = (cells[i] ?? "").trim();
    });
    const line = r + 1;
    if (!record.name || !record.sku) {
      failed++;
      errors.push(`Row ${line}: name and sku are required`);
      continue;
    }

    try {
      const categoryName = record.category?.trim();
      let categoryId: string | null = null;
      if (categoryName) {
        const cat = await sqlOne<{ id: string }>(
          `insert into product_categories (business_id, name) values ($1,$2)
           on conflict (business_id, name) do update set name=excluded.name returning id`,
          [ctx.business.id, categoryName],
        );
        categoryId = cat?.id ?? null;
      }

      let supplierId: string | null = null;
      if (record.supplier?.trim()) {
        const existingSupplier = await sqlOne<{ id: string }>(
          `select id from suppliers where business_id=$1 and lower(name)=lower($2)`,
          [ctx.business.id, record.supplier.trim()],
        );
        supplierId =
          existingSupplier?.id ??
          (
            await sqlOne<{ id: string }>(
              `insert into suppliers (business_id, name) values ($1,$2) returning id`,
              [ctx.business.id, record.supplier.trim()],
            )
          )?.id ??
          null;
      }

      const trackExpiry = ["true", "yes", "1", "y"].includes((record.track_expiry || "").toLowerCase()) || Boolean(record.expiry_date);

      const existing = await sqlOne<{ id: string }>(
        `select id from products where business_id=$1 and lower(sku)=lower($2) and deleted_at is null`,
        [ctx.business.id, record.sku],
      );

      let productId = existing?.id;
      if (existing) {
        if (mode === "merge") {
          await execute(
            `update products set name=$3, barcode=coalesce(nullif($4,''), barcode), category_id=coalesce($5, category_id),
                unit=coalesce(nullif($6,''), unit),
                purchase_price=case when $7 <> '' then $7::numeric else purchase_price end,
                selling_price=case when $8 <> '' then $8::numeric else selling_price end,
                min_stock=case when $9 <> '' then $9::numeric else min_stock end,
                max_stock=case when $10 <> '' then $10::numeric else max_stock end,
                supplier_id=coalesce($11, supplier_id), storage_location=coalesce(nullif($12,''), storage_location),
                track_expiry=$13, updated_at=now()
             where id=$1 and business_id=$2`,
            [
              existing.id,
              ctx.business.id,
              record.name,
              record.barcode ?? "",
              categoryId,
              record.unit ?? "",
              record.purchase_price ?? "",
              record.selling_price ?? "",
              record.min_stock ?? "",
              record.max_stock ?? "",
              supplierId,
              record.location ?? "",
              trackExpiry,
            ],
          );
        }
        updated++;
      } else {
        if (used >= ctx.entitlements.productLimit) {
          failed++;
          errors.push(`Row ${line}: product limit of ${ctx.entitlements.productLimit} reached`);
          continue;
        }
        const inserted = await sqlOne<{ id: string }>(
          `insert into products (business_id, name, sku, barcode, category_id, unit, purchase_price, selling_price,
              min_stock, max_stock, supplier_id, storage_location, track_expiry)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id`,
          [
            ctx.business.id,
            record.name,
            record.sku,
            record.barcode || null,
            categoryId,
            record.unit || "pcs",
            Number(record.purchase_price || 0),
            Number(record.selling_price || 0),
            Number(record.min_stock || 0),
            record.max_stock ? Number(record.max_stock) : null,
            supplierId,
            record.location || null,
            trackExpiry,
          ],
        );
        productId = inserted?.id;
        used++;
        created++;
      }

      const qty = Number(record.quantity || 0);
      if (productId && qty > 0) {
        await recordMovement({
          businessId: ctx.business.id,
          userId: ctx.user.id,
          productId,
          type: "received",
          quantity: qty,
          unitCost: Number(record.purchase_price || 0),
          batchNumber: record.batch_number || null,
          expiryDate: trackExpiry && record.expiry_date ? record.expiry_date : null,
          reference: "IMPORT",
          notes: "Imported from CSV",
        });
      }
    } catch (error: any) {
      failed++;
      errors.push(`Row ${line}: ${error?.message ?? "could not import"}`);
    }
  }

  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "product.imported",
    metadata: { created, updated, failed },
  });
  revalidatePath("/inventory");
  revalidatePath("/dashboard");

  return {
    ok: true,
    message: `Import finished — ${created} created, ${updated} updated, ${failed} skipped.${errors.length ? ` First issues: ${errors.slice(0, 4).join("; ")}` : ""}`,
  };
}

export async function resolveAlertAction(formData: FormData): Promise<void> {
  const ctx = await requireBusiness();
  const id = String(formData.get("id") || "");
  const mode = String(formData.get("mode") || "resolve");
  if (mode === "acknowledge") await acknowledgeAlert(ctx.business.id, id);
  else await resolveAlert(ctx.business.id, id);
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: `alert.${mode}`,
    entity: "stock_alert",
    entityId: id,
  });
  revalidatePath("/expiry");
  revalidatePath("/low-stock");
  revalidatePath("/dashboard");
}
