/**
 * Shown while a signed-in page fetches its data, so a click feels instant and
 * the layout does not jump when the real content arrives.
 */
export default function AppLoading() {
  return (
    <div className="overlay-fade" aria-busy="true">
      <span className="sr-only">Loading page</span>

      <div className="mb-6 space-y-2">
        <div className="h-6 w-48 animate-pulse rounded-md bg-muted" />
        <div className="h-3.5 w-72 max-w-full animate-pulse rounded bg-muted" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-56 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
    </div>
  );
}
