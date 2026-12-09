import type { MetadataRoute } from "next";

const BASE = "https://stockpilotai.trade";

/**
 * Only the marketing pages are for search engines. Everything behind a login,
 * the API and the checkout are closed to crawlers.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin",
          "/dashboard",
          "/inventory",
          "/movements",
          "/expiry",
          "/low-stock",
          "/assistant",
          "/analytics",
          "/reports",
          "/purchase-orders",
          "/team",
          "/integrations",
          "/billing",
          "/settings",
          "/support",
          "/account",
          "/onboarding",
          "/checkout",
          "/invite",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/verify-email",
          "/suspended",
        ],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  };
}
