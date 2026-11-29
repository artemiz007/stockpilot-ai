import Link from "next/link";
import { Download, PackagePlus, Plus, Search, Upload } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { categories, productList, suppliers } from "@/lib/queries";
import { formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { Banner } from "@/components/ui/feedback";
import { formatDate } from "@/lib/utils";
import { AddCategoryForm, AddSupplierForm } from "@/components/inventory/quick-forms";

export const metadata = { title: "Inventory" };
export const dynamic = "force-dynamic";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; low?: string; expiring?: string; archived?: string; page?: string }>;
}) {
  const ctx = await requireBusiness();
  const params = await searchParams;
  const page = Math.max(1, Number(params.page || 1));
  const limit = 50;

  const [list, cats, sups] = await Promise.all([
    productList(ctx.business.id, {
      search: params.q,
      categoryId: params.category,
      status: params.status,
      lowOnly: params.low === "1",
      expiringOnly: params.expiring === "1",
      limit,
      offset: (page - 1) * limit,
    }),
    categories(ctx.business.id),
    suppliers(ctx.business.id),
  ]);

  const isOwner = ctx.membership.role === "owner";
  const currency = ctx.business.currency;
  const pages = Math.max(1, Math.ceil(list.total / limit));

  return (
    <div>
      <PageHeader
        title="Inventory"
        description={`${list.total} product${list.total === 1 ? "" : "s"} · plan limit ${ctx.entitlements.productLimit}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <a href="/api/inventory/export" download>
                <Download className="h-4 w-4" /> Export CSV
              </a>
            </Button>
            {isOwner ? (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href="/inventory/import">
                    <Upload className="h-4 w-4" /> Import
                  </Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/inventory/new">
                    <Plus className="h-4 w-4" /> Add product
                  </Link>
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {params.archived ? <Banner tone="success" className="mb-4">Product archived. Its history is preserved and it no longer counts toward alerts.</Banner> : null}

      <Card className="mb-4 p-3">
        <form className="flex flex-wrap items-end gap-2" method="get">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input name="q" defaultValue={params.q} placeholder="Search name, SKU or barcode" className="pl-8" />
          </div>
          <Select name="category" defaultValue={params.category} className="w-auto min-w-[140px]">
            <option value="">All categories</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select name="status" defaultValue={params.status} className="w-auto min-w-[110px]">
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All statuses</option>
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input type="checkbox" name="low" value="1" defaultChecked={params.low === "1"} className="h-3.5 w-3.5 accent-[var(--primary)]" />
            Low stock only
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input type="checkbox" name="expiring" value="1" defaultChecked={params.expiring === "1"} className="h-3.5 w-3.5 accent-[var(--primary)]" />
            Expiring ≤30d
          </label>
          <Button type="submit" size="sm" variant="secondary">Filter</Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/inventory">Reset</Link>
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {list.rows.length === 0 ? (
          <EmptyState
            title="No products match"
            description={list.total === 0 ? "Add your first product or import a CSV to get started." : "Try clearing the filters or searching for a different term."}
            action={
              isOwner ? (
                <Button asChild size="sm">
                  <Link href="/inventory/new">
                    <PackagePlus className="h-4 w-4" /> Add product
                  </Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Product</TH>
                <TH>Category</TH>
                <TH align="right">On hand</TH>
                <TH align="right">Min / Max</TH>
                <TH align="right">Value</TH>
                <TH>Nearest expiry</TH>
                <TH>Status</TH>
              </TR>
            </THead>
            <TBody>
              {list.rows.map((p) => (
                <TR key={p.id}>
                  <TD>
                    <Link href={`/inventory/${p.id}`} className="font-medium hover:text-primary">
                      {p.name}
                    </Link>
                    <p className="text-[11px] text-muted-foreground">
                      {p.sku}
                      {p.barcode ? ` · ${p.barcode}` : ""} · {p.batchCount} batch{p.batchCount === 1 ? "" : "es"}
                    </p>
                  </TD>
                  <TD className="text-xs text-muted-foreground">{p.categoryName || "—"}</TD>
                  <TD align="right" className="tabular-nums">
                    <span className={p.low ? "font-medium text-warning" : ""}>
                      {p.currentQuantity} {p.unit}
                    </span>
                  </TD>
                  <TD align="right" className="text-xs tabular-nums text-muted-foreground">
                    {p.minStock} / {p.maxStock ?? "—"}
                  </TD>
                  <TD align="right" className="text-xs tabular-nums">{formatMoney(p.currentQuantity * p.purchasePrice, currency)}</TD>
                  <TD className="text-xs">
                    {p.nearestExpiry ? (
                      <span className={new Date(p.nearestExpiry) < new Date() ? "text-danger" : ""}>{formatDate(p.nearestExpiry)}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TD>
                  <TD>
                    {p.low ? <Badge tone="warning">Low stock</Badge> : p.status === "archived" ? <Badge tone="muted">Archived</Badge> : <Badge tone="success">In stock</Badge>}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      {pages > 1 ? (
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/inventory?${new URLSearchParams({ ...params, page: String(page - 1) } as any).toString()}`}>Previous</Link>
              </Button>
            ) : null}
            {page < pages ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/inventory?${new URLSearchParams({ ...params, page: String(page + 1) } as any).toString()}`}>Next</Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {isOwner ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <AddCategoryForm />
          <AddSupplierForm />
        </div>
      ) : null}

      {sups.length > 0 ? (
        <Card className="mt-4">
          <div className="border-b border-border px-5 py-3 text-sm font-semibold">Suppliers</div>
          <Table>
            <THead>
              <TR>
                <TH>Supplier</TH>
                <TH>Contact</TH>
                <TH align="right">Lead time</TH>
              </TR>
            </THead>
            <TBody>
              {sups.map((s) => (
                <TR key={s.id}>
                  <TD className="font-medium">{s.name}</TD>
                  <TD className="text-xs text-muted-foreground">{[s.contact_name, s.email, s.phone].filter(Boolean).join(" · ") || "—"}</TD>
                  <TD align="right" className="text-xs">{s.lead_time_days} days</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      ) : null}
    </div>
  );
}
