/**
 * Shown while a super-admin screen fetches its data.
 */
export default function AdminLoading() {
  return (
    <div className="overlay-fade" aria-busy="true">
      <span className="sr-only">Loading page</span>

      <div className="mb-5 space-y-2">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
        <div className="h-3 w-64 max-w-full animate-pulse rounded bg-muted" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-20 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>

      <div className="mt-4 h-64 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );
}
