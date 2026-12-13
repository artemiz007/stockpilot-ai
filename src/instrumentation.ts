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
