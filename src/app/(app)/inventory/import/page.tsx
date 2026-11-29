import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ImportForm } from "@/components/inventory/import-form";

export const metadata = { title: "Import products" };
export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const ctx = await requireBusiness();
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Import products"
        description="Upload a CSV exported from Excel or Google Sheets. Existing SKUs are updated; quantities are added as received stock."
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/inventory"><ArrowLeft className="h-4 w-4" /> Back</Link>
          </Button>
        }
      />
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>CSV import</CardTitle>
          <Button asChild size="sm" variant="outline">
            <a href="/api/inventory/template" download>
              <Download className="h-4 w-4" /> Template
            </a>
          </Button>
        </CardHeader>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Column reference</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3">Column</th>
                <th className="py-2 pr-3">Required</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[
                ["name", "yes", "Product display name"],
                ["sku", "yes", "Unique per business; used to match existing products"],
                ["barcode", "no", "EAN/UPC if you scan"],
                ["category", "no", "Created automatically if missing"],
                ["unit", "no", "pcs, kg, litre… defaults to pcs"],
                ["purchase_price / selling_price", "no", "Numbers only, no currency symbol"],
                ["quantity", "no", "Added as received stock (never silently overwrites)"],
                ["min_stock / max_stock", "no", "Minimum drives low-stock alerts"],
                ["supplier", "no", "Matched by name, created if missing"],
                ["location", "no", "Storage location"],
                ["track_expiry", "no", "true/false — inferred from expiry_date"],
                ["expiry_date", "no", "YYYY-MM-DD"],
                ["batch_number", "no", "Reuse to add to an existing batch"],
              ].map(([col, req, note]) => (
                <tr key={col}>
                  <td className="py-1.5 pr-3 font-mono text-[11px]">{col}</td>
                  <td className="py-1.5 pr-3">{req}</td>
                  <td className="py-1.5 text-muted-foreground">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
