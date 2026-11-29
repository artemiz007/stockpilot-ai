/**
 * Minimal dependency-free PDF writer for tax invoices.
 * Produces a one-page A4 document using the built-in Helvetica fonts, so it works
 * in the Node/Next runtime without native modules, headless browsers or paid services.
 */

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;

export type Rgb = [number, number, number];

const INK: Rgb = [0.09, 0.11, 0.15];
const MUTED: Rgb = [0.42, 0.46, 0.53];
const RULE: Rgb = [0.85, 0.87, 0.9];
const BRAND: Rgb = [0.05, 0.09, 0.16];

/** PDF strings are latin-1; replace anything outside WinAnsi so the file stays valid. */
function escapeText(value: string): string {
  return String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function color([r, g, b]: Rgb): string {
  return `${r} ${g} ${b}`;
}

export class InvoicePdf {
  private ops: string[] = [];

  /** Draw text with the top-left of the baseline measured from the top of the page. */
  text(x: number, y: number, value: string, opts: { size?: number; bold?: boolean; color?: Rgb } = {}) {
    const { size = 10, bold = false, color: fill = INK } = opts;
    const font = bold ? "F2" : "F1";
    this.ops.push(
      `BT /${font} ${size} Tf ${color(fill)} rg ${x.toFixed(2)} ${(PAGE_HEIGHT - y).toFixed(2)} Td (${escapeText(value)}) Tj ET`,
    );
  }

  /** Text aligned to the right edge of `right`. */
  textRight(right: number, y: number, value: string, opts: { size?: number; bold?: boolean; color?: Rgb } = {}) {
    const size = opts.size ?? 10;
    const width = String(value ?? "").length * size * 0.52;
    this.text(right - width, y, value, opts);
  }

  line(x1: number, y1: number, x2: number, y2: number, opts: { width?: number; color?: Rgb } = {}) {
    const { width = 0.6, color: stroke = RULE } = opts;
    this.ops.push(
      `${width} w ${color(stroke)} RG ${x1} ${(PAGE_HEIGHT - y1).toFixed(2)} m ${x2} ${(PAGE_HEIGHT - y2).toFixed(2)} l S`,
    );
  }

  rect(x: number, y: number, width: number, height: number, fill: Rgb) {
    this.ops.push(`${color(fill)} rg ${x} ${(PAGE_HEIGHT - y - height).toFixed(2)} ${width} ${height} re f`);
  }

  /** Break a long string into lines that fit roughly `maxChars` characters. */
  wrap(value: string, maxChars: number): string[] {
    const words = String(value ?? "").split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > maxChars && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  build(): Buffer {
    const content = this.ops.join("\n");
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
      `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    ];

    let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const offsets: number[] = [];
    objects.forEach((body, index) => {
      offsets[index + 1] = Buffer.byteLength(pdf, "latin1");
      pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });

    const xrefOffset = Buffer.byteLength(pdf, "latin1");
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return Buffer.from(pdf, "latin1");
  }
}

export function pdfMoney(value: number, currency: string): string {
  const amount = Number.isFinite(value) ? value : 0;
  const formatted = amount.toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency} ${formatted}`;
}

export function pdfDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export { PAGE_WIDTH, PAGE_HEIGHT };
