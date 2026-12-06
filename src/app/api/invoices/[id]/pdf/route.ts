import { NextResponse } from "next/server";
import { getBusinessContext } from "@/lib/auth";
import { sqlOne } from "@/lib/db";
import { audit } from "@/lib/audit";
import { platformVatRate } from "@/lib/billing";
import { InvoicePdf, pdfDate, pdfMoney } from "@/lib/pdf";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const ctx = await getBusinessContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const invoice = await sqlOne<any>(
    `select i.id, i.number, i.amount, i.subtotal, i.vat_amount, i.vat_rate, i.currency, i.status,
            i.issued_at, i.period_start, i.period_end, i.metadata,
            b.name as business_name, b.address as business_address, b.contact_email,
            b.tax_number as business_trn, b.country,
            p.name as plan_name, s.billing_interval
     from invoices i
     join businesses b on b.id = i.business_id
     left join subscriptions s on s.id = i.subscription_id
     left join plans p on p.id = s.plan_id
     where i.id = $1 and i.business_id = $2`,
    [id, ctx.business.id],
  );

  // A missing invoice and another tenant's invoice are indistinguishable on purpose.
  if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

  const currency = String(invoice.currency || ctx.business.currency || "AED").toUpperCase();
  const total = Number(invoice.amount || 0);
  const subtotal = invoice.subtotal === null || invoice.subtotal === undefined ? total : Number(invoice.subtotal);
  const vatAmount = Number(invoice.vat_amount || 0);
  // Invoices are immutable snapshots; fall back to the platform rate only for legacy rows.
  const vatRate = invoice.vat_rate === null || invoice.vat_rate === undefined ? platformVatRate() : Number(invoice.vat_rate);

  const meta = typeof invoice.metadata === "string" ? safeJson(invoice.metadata) : invoice.metadata || {};
  const planLabel = invoice.plan_name || meta.plan || "Subscription";
  const interval = invoice.billing_interval === "year" ? "annual" : "monthly";

  const sellerName = process.env.PLATFORM_LEGAL_NAME || "StockPilot AI";
  const sellerTrn = process.env.PLATFORM_TRN || "";
  const sellerAddress = process.env.PLATFORM_ADDRESS || "Dubai, United Arab Emirates";
  const sellerEmail = process.env.PLATFORM_EMAIL || "billing@stockpilotai.trade";

  const doc = new InvoicePdf();

  // Header band
  doc.rect(0, 0, 595.28, 104, [0.05, 0.09, 0.16]);
  doc.text(48, 46, sellerName, { size: 21, bold: true, color: [1, 1, 1] });
  doc.text(48, 66, sellerAddress, { size: 9, color: [0.72, 0.77, 0.85] });
  doc.text(48, 80, sellerEmail, { size: 9, color: [0.72, 0.77, 0.85] });
  // "Tax invoice" is only accurate when tax was actually charged on it.
  doc.textRight(547, 44, vatAmount > 0 ? "TAX INVOICE" : "INVOICE", { size: 18, bold: true, color: [1, 1, 1] });
  doc.textRight(547, 64, invoice.number, { size: 10, color: [0.72, 0.77, 0.85] });
  if (sellerTrn) doc.textRight(547, 80, `TRN ${sellerTrn}`, { size: 9, color: [0.72, 0.77, 0.85] });

  // Bill-to block
  doc.text(48, 140, "BILLED TO", { size: 8, bold: true, color: [0.42, 0.46, 0.53] });
  doc.text(48, 160, invoice.business_name, { size: 13, bold: true });
  let billY = 176;
  for (const line of doc.wrap(invoice.business_address || "—", 46).slice(0, 3)) {
    doc.text(48, billY, line, { size: 9, color: [0.42, 0.46, 0.53] });
    billY += 13;
  }
  if (invoice.contact_email) {
    doc.text(48, billY, invoice.contact_email, { size: 9, color: [0.42, 0.46, 0.53] });
    billY += 13;
  }
  if (invoice.business_trn) {
    doc.text(48, billY, `TRN ${invoice.business_trn}`, { size: 9, color: [0.42, 0.46, 0.53] });
  }

  // Invoice meta, right column
  const metaX = 360;
  const rows: [string, string][] = [
    ["Invoice number", invoice.number],
    ["Issue date", pdfDate(invoice.issued_at)],
    ["Period", `${pdfDate(invoice.period_start)} — ${pdfDate(invoice.period_end)}`],
    ["Status", String(invoice.status || "paid").toUpperCase()],
  ];
  rows.forEach(([label, value], index) => {
    const y = 140 + index * 18;
    doc.text(metaX, y, label, { size: 8, color: [0.42, 0.46, 0.53] });
    doc.textRight(547, y, value, { size: 9, bold: index === 3 });
  });

  // Line items table
  const tableTop = 260;
  doc.rect(48, tableTop, 499, 26, [0.95, 0.96, 0.98]);
  doc.text(58, tableTop + 17, "DESCRIPTION", { size: 8, bold: true, color: [0.42, 0.46, 0.53] });
  doc.textRight(460, tableTop + 17, "QTY", { size: 8, bold: true, color: [0.42, 0.46, 0.53] });
  doc.textRight(537, tableTop + 17, "AMOUNT", { size: 8, bold: true, color: [0.42, 0.46, 0.53] });

  const itemY = tableTop + 52;
  doc.text(58, itemY, `${planLabel} — ${interval} subscription`, { size: 10.5, bold: true });
  doc.text(58, itemY + 15, `${pdfDate(invoice.period_start)} to ${pdfDate(invoice.period_end)}`, {
    size: 8.5,
    color: [0.42, 0.46, 0.53],
  });
  doc.textRight(460, itemY, "1", { size: 10 });
  doc.textRight(537, itemY, pdfMoney(subtotal, currency), { size: 10 });

  doc.line(48, tableTop + 76, 547, tableTop + 76);

  // Totals
  let totalY = tableTop + 102;
  const totalRows: [string, string, boolean][] = [
    ["Subtotal (excl. VAT)", pdfMoney(subtotal, currency), false],
    [`VAT ${vatRate}%`, pdfMoney(vatAmount, currency), false],
    ["Total due", pdfMoney(total, currency), true],
  ];
  totalRows.forEach(([label, value, strong], index) => {
    const y = totalY + index * 20;
    if (strong) doc.line(340, y - 12, 547, y - 12);
    doc.text(340, y, label, { size: strong ? 11 : 10, bold: strong, color: strong ? [0.09, 0.11, 0.15] : [0.42, 0.46, 0.53] });
    doc.textRight(547, y, value, { size: strong ? 12 : 10, bold: strong });
  });

  if (vatAmount === 0) {
    doc.text(48, totalY + 44, "No VAT was charged on this invoice.", { size: 8.5, color: [0.42, 0.46, 0.53] });
  }

  // Footer
  doc.line(48, 760, 547, 760);
  doc.text(48, 776, "Thank you for your business.", { size: 9, color: [0.42, 0.46, 0.53] });
  doc.text(48, 790, "Computer-generated tax invoice — no signature required.", { size: 8, color: [0.42, 0.46, 0.53] });
  doc.textRight(547, 776, sellerName, { size: 9, bold: true, color: [0.42, 0.46, 0.53] });
  if (sellerTrn) doc.textRight(547, 790, `TRN ${sellerTrn}`, { size: 8, color: [0.42, 0.46, 0.53] });

  const pdf = doc.build();

  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "invoice.downloaded",
    entity: "invoice",
    entityId: invoice.id,
    metadata: { number: invoice.number, total, vatAmount },
  });

  const filename = `invoice-${String(invoice.number).replace(/[^A-Za-z0-9._-]/g, "-")}.pdf`;
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function safeJson(value: string): any {
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}
