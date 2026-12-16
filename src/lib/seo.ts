import type { Metadata } from "next";

export const SITE_URL = "https://stockpilotai.trade";
export const SITE_NAME = "StockPilot AI";
export const DEFAULT_DESCRIPTION =
  "StockPilot AI tracks inventory, batches and expiry dates for groceries, restaurants and warehouses — with low-stock alerts, reorder suggestions, automated reports and an AI assistant that answers from your real data.";

type PageSeo = {
  title: string;
  description?: string;
  path: string;
  image: string;
};

/** Build metadata for a public page with its own canonical, social URL and preview image. */
export function pageMetadata({ title, description, path, image }: PageSeo): Metadata {
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  const socialDescription = description ?? DEFAULT_DESCRIPTION;
  const socialImage = {
    url: image,
    width: 1200,
    height: 630,
    alt: `${SITE_NAME} — ${title}`,
  };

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
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: socialDescription,
      images: [socialImage],
    },
  };
}
