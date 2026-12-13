/**
 * Close the embedded database before the server stops.
 *
 * Local development keeps Postgres files open in .data/pg. A hard kill can
 * corrupt them, so Ctrl+C and a normal termination close the database first.
 * Requests from the dev-stop script are handled in /api/dev/stop.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV === "production") return;
  if (process.env.DATABASE_URL?.trim()) return;

  // Node-only: the Edge runtime cannot register process signal handlers.
  await (await import("@/lib/dev-shutdown")).installDevShutdown();
}

/**
 * Error monitoring. Next calls `onRequestError` for every unhandled error in a
 * route handler, server action, page render or proxy, so a failure that no user
 * reports still sends one email to PLATFORM_EMAIL.
 *
 * Development errors stay in the console. Set ALERT_IN_DEV=true to send them too.
 */
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routePath: string; routeType: string },
): Promise<void> {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error(`[error] ${request.method} ${request.path} (${context.routePath || "unknown"}): ${message}`);

  const production = process.env.NODE_ENV === "production";
  if (!production && process.env.ALERT_IN_DEV !== "true") return;

  try {
    const { alertRequestError } = await import("@/lib/alerts");
    await alertRequestError({
      error,
      path: request.path,
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    });
  } catch (failed) {
    console.error("[error] could not send the alert", failed);
  }
}
