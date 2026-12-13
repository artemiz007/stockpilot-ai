/**
 * Close the embedded database before the dev server stops.
 *
 * This module uses Node APIs, so `src/instrumentation.ts` loads it only when
 * NEXT_RUNTIME is "nodejs". Ctrl+C and a normal termination then close the
 * database instead of leaving .data/pg mid-write.
 */
export async function installDevShutdown(): Promise<void> {
  const { closeDatabase } = await import("@/lib/db-shutdown");

  let closing = false;
  const shutdown = async (signal: string) => {
    if (closing) return;
    closing = true;
    try {
      await closeDatabase();
      console.log(`[db] embedded database closed on ${signal}`);
    } catch (error) {
      console.error("[db] could not close the embedded database", error);
    }
    process.exit(0);
  };

  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(signal, () => void shutdown(signal));
  }
}
