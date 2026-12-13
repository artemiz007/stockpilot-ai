/**
 * A short, Edge-safe handshake between the database layer and the process
 * shutdown handlers. `src/lib/db.ts` registers its closer here, so
 * `src/instrumentation.ts` can close the embedded database without importing
 * the database module into the Edge runtime.
 */
type Closer = () => Promise<void>;

let closer: Closer | null = null;

export function setDatabaseCloser(fn: Closer): void {
  closer = fn;
}

export async function closeDatabase(): Promise<void> {
  if (!closer) return;
  try {
    await closer();
  } finally {
    closer = null;
  }
}
