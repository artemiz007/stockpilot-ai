import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { getReport, reportToText } from "@/lib/reports";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Report details" };
export const dynamic = "force-dynamic";

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireBusiness();
  const { id } = await params;
  const report = await getReport(ctx.business.id, id);
  if (!report) notFound();

  const payload = typeof report.payload === "string" ? JSON.parse(report.payload) : report.payload;
  const { title, body } = reportToText(payload, report.type);

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={`${String(report.period_start).slice(0, 10)} → ${String(report.period_end).slice(0, 10)}`}
        title={title}
        description={`${payload.businessName} · generated ${formatDate(report.created_at)}`}
        actions={
          <>
            <Button asChild variant="ghost" size="sm">
              <Link href="/reports"><ArrowLeft className="h-4 w-4" /> Reports</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/reports/${report.id}/csv`} download>
                <Download className="h-4 w-4" /> CSV
              </a>
            </Button>
          </>
        }
      />
      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <Badge tone="default" className="capitalize">{report.type}</Badge>
            <Badge tone={report.status === "sent" ? "success" : "muted"}>{report.status}</Badge>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{body}</pre>
        </CardContent>
      </Card>
    </div>
  );
}
