/** Routes that use the signed-in console layout. Public pages hide the grid and randomise the accent. */
export const CONSOLE_PATHS = [
  "/dashboard",
  "/inventory",
  "/movements",
  "/expiry",
  "/low-stock",
  "/automations",
  "/chat",
  "/purchase-orders",
  "/assistant",
  "/analytics",
  "/reports",
  "/team",
  "/integrations",
  "/billing",
  "/settings",
  "/support",
  "/account",
  "/onboarding",
  "/admin",
] as const;

export function isConsolePath(pathname: string) {
  return CONSOLE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
