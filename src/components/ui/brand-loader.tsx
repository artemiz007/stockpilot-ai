import { BrandBadge } from "@/components/brand-logo";

/** Small animated brand mark shown while a page fetches its data. */
export function BrandLoader({ label = "Loading page" }: { label?: string }) {
  return (
    <div className="brand-loader" role="status" aria-live="polite">
      <span className="brand-loader-mark">
        <BrandBadge className="h-9 w-9" />
        <span className="brand-loader-ring" aria-hidden="true" />
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}
