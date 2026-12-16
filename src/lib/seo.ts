import type { Metadata } from "next";

export const SITE_URL = "https://stockpilotai.trade";
export const SITE_NAME = "StockPilot AI";
export const DEFAULT_DESCRIPTION =
  "StockPilot AI tracks inventory, batches and expiry dates for groceries, restaurants and warehouses — with low-stock alerts, reorder suggestions, automated reports and an AI assistant that answers from your real data.";

type PageSeo = {
  title: string;
  description?: string;
  path: string;
};

/** Build metadata for a public page with its own canonical and social-share URL. */
export function pageMetadata({ title, description, path }: PageSeo): Metadata {
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  const socialDescription = description ?? DEFAULT_DESCRIPTION;

  return {
    title,
    ...(description ? { description } : {}),
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url,
      title,
      description: socialDescription,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: socialDescription,
    },
  };
}
