import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { categories, suppliers } from "@/lib/queries";
import { PageHeader } from "@/components/page-header";
import { ProductForm } from "@/components/inventory/product-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/feedback";

export const metadata = { title: "Add product" };
export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const ctx = await requireBusiness();
  if (ctx.membership.role !== "owner") {
    return <Banner tone="danger">Only the business owner can add products.</Banner>;
  }
  const [cats, sups] = await Promise.all([categories(ctx.business.id), suppliers(ctx.business.id)]);

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Add product"
        description="Products with expiry tracking keep batches; everything else keeps a single running balance."
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/inventory"><ArrowLeft className="h-4 w-4" /> Back</Link>
          </Button>
        }
      />
      <Card>
        <CardContent className="pt-5">
          <ProductForm categories={cats} suppliers={sups} />
        </CardContent>
      </Card>
    </div>
  );
}
