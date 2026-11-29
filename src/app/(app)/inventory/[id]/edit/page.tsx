import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { categories, productDetail, suppliers } from "@/lib/queries";
import { PageHeader } from "@/components/page-header";
import { ProductForm } from "@/components/inventory/product-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireBusiness();
  if (ctx.membership.role !== "owner") return <Banner tone="danger">Only the business owner can edit products.</Banner>;
  const { id } = await params;
  const [detail, cats, sups] = await Promise.all([
    productDetail(ctx.business.id, id),
    categories(ctx.business.id),
    suppliers(ctx.business.id),
  ]);
  if (!detail) notFound();
  const p = detail.product;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={`Edit ${p.name}`}
        description="Quantities are managed through stock movements, not edited directly."
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href={`/inventory/${p.id}`}><ArrowLeft className="h-4 w-4" /> Back</Link>
          </Button>
        }
      />
      <Card>
        <CardContent className="pt-5">
          <ProductForm
            categories={cats}
            suppliers={sups}
            values={{
              id: p.id,
              name: p.name,
              sku: p.sku,
              barcode: p.barcode,
              categoryId: p.categoryId,
              description: p.description,
              unit: p.unit,
              purchasePrice: p.purchasePrice,
              sellingPrice: p.sellingPrice,
              minStock: p.minStock,
              maxStock: p.maxStock,
              supplierId: p.supplierId,
              storageLocation: p.storageLocation,
              trackExpiry: p.trackExpiry,
              status: p.status,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
