import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 4 * 1024 * 1024;

type ScanResult = {
  name: string | null;
  sku: string | null;
  batchNumber: string | null;
  expiryDate: string | null;
  confidence: number | null;
};

export async function POST(request: Request) {
  const ctx = await requireBusiness();

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ configured: false, result: null, error: "AI assistant is not configured. Add OPENAI_API_KEY (a vision-capable model) to enable label scanning." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ configured: true, result: null, error: "Invalid form data." }, { status: 400 });
  }
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ configured: true, result: null, error: "No image uploaded." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ configured: true, result: null, error: "Image too large (max 4 MB)." }, { status: 413 });
  }

  const mime = file.type || "image/jpeg";
  const buf = Buffer.from(await file.arrayBuffer());
  const b64 = buf.toString("base64");
  const dataUrl = `data:${mime};base64,${b64}`;

  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini";

  const prompt =
    "You are reading a photo of a product label. Extract the following and return ONLY a compact JSON object (no markdown, no prose) with these keys: " +
    '"name" (product name as printed, string or null), ' +
    '"sku" (SKU or barcode digits if visible, string or null), ' +
    '"batchNumber" (batch/lot number if visible, string or null), ' +
    '"expiryDate" (expiry date as YYYY-MM-DD if visible, else null), ' +
    '"confidence" (your confidence 0 to 1). ' +
    "If a field is not visible or unreadable, use null. Do not guess dates.";

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 300,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      return NextResponse.json({ configured: true, result: null, error: `Vision model ${res.status}: ${body.slice(0, 200)}` }, { status: 502 });
    }
    const data: any = await res.json();
    const content = data?.choices?.[0]?.message?.content ?? "";
    const cleaned = String(content).trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    let parsed: ScanResult;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ configured: true, result: null, error: "Could not parse model response.", raw: cleaned.slice(0, 300) }, { status: 502 });
    }
    return NextResponse.json({ configured: true, result: parsed, error: null });
  } catch (error: any) {
    return NextResponse.json({ configured: true, result: null, error: String(error?.message ?? error) }, { status: 500 });
  }
}