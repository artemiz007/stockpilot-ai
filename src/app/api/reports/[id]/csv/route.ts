import { NextResponse } from "next/server";
import { getBusinessContext } from "@/lib/auth";
import { getReport, reportCsv } from "@/lib/reports";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getBusinessContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const report = await getReport(ctx.business.id, id);
  if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const payload = typeof report.payload === "string" ? JSON.parse(report.payload) : report.payload;
  return new NextResponse(reportCsv(payload), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="report-${report.type}-${String(report.period_end).slice(0, 10)}.csv"`,
    },
  });
}
