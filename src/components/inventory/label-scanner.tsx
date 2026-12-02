"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/feedback";

type ScanResult = {
  name: string | null;
  sku: string | null;
  batchNumber: string | null;
  expiryDate: string | null;
  confidence: number | null;
};

export type LabelScannerApply = (r: ScanResult) => void;

export function LabelScanner({ onApply }: { onApply: (r: ScanResult) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  async function handleFile(file: File) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch("/api/inventory/scan-label", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || data?.error) {
        setError(data?.error || `Scan failed (${res.status})`);
        return;
      }
      if (!data?.configured) {
        setError(data?.error || "AI not configured.");
        return;
      }
      setResult(data.result as ScanResult);
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-dashed border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {busy ? "Scanning…" : "Scan label photo"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />
        <p className="text-[11px] text-muted-foreground">
          Photo of the product label — extracts name, batch and expiry date. Needs an AI key.
        </p>
      </div>
      {error ? <Banner tone="danger" className="mt-2">{error}</Banner> : null}
      {result ? (
        <div className="mt-2 space-y-2 rounded-md bg-muted/40 p-2 text-xs">
          <p className="font-medium">Detected</p>
          <ul className="space-y-0.5 text-muted-foreground">
            <li>Name: {result.name ?? "—"}</li>
            <li>SKU: {result.sku ?? "—"}</li>
            <li>Batch: {result.batchNumber ?? "—"}</li>
            <li>Expiry: {result.expiryDate ?? "—"}</li>
            {result.confidence != null ? <li>Confidence: {Math.round(result.confidence * 100)}%</li> : null}
          </ul>
          <Button type="button" size="sm" onClick={() => onApply(result)}>
            Apply to form
          </Button>
        </div>
      ) : null}
    </div>
  );
}