import { BrandLoader } from "@/components/ui/brand-loader";

/**
 * Shown while a signed-in page fetches its data, so a click feels instant and
 * the layout does not jump when the real content arrives.
 */
export default function AppLoading() {
  return (
    <div className="overlay-fade" aria-busy="true">
      <BrandLoader />

      <div className="mb-6 space-y-2">
        <div className="skeleton h-6 w-48 rounded-md" />
        <div className="skeleton h-3.5 w-72 max-w-full rounded" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton h-24 rounded-xl" />
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="skeleton h-56 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
