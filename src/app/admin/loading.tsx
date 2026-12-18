import { BrandLoader } from "@/components/ui/brand-loader";

/**
 * Shown while a super-admin screen fetches its data.
 */
export default function AdminLoading() {
  return (
    <div className="overlay-fade" aria-busy="true">
      <BrandLoader />

      <div className="mb-5 space-y-2">
        <div className="skeleton h-5 w-40 rounded" />
        <div className="skeleton h-3 w-64 max-w-full rounded" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="skeleton h-20 rounded-xl" />
        ))}
      </div>

      <div className="skeleton mt-4 h-64 rounded-xl" />
    </div>
  );
}
