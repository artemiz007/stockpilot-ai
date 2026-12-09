import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "StockPilot AI — AI inventory & expiry management for food businesses",
    template: "%s · StockPilot AI",
  },
  description:
    "StockPilot AI tracks inventory, batches and expiry dates for groceries, restaurants and warehouses — with low-stock alerts, reorder suggestions, automated reports and an AI assistant that answers from your real data.",
  applicationName: "StockPilot AI",
  metadataBase: new URL("https://stockpilotai.trade"),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "StockPilot AI",
    url: "https://stockpilotai.trade",
    title: "StockPilot AI — AI inventory & expiry management for food businesses",
    description:
      "Track stock, batches and expiry dates, get low-stock alerts and ask an AI assistant that answers from your real inventory data.",
  },
  twitter: {
    card: "summary_large_image",
    title: "StockPilot AI — AI inventory & expiry management",
    description: "Inventory, batch expiry and low-stock alerts for food businesses, with an AI assistant on your real data.",
  },
  keywords: ["inventory management", "expiry tracking", "restaurant inventory", "grocery software", "stock alerts", "AI inventory assistant"],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f9fc" },
    { media: "(prefers-color-scheme: dark)", color: "#070c14" },
  ],
};

const themeScript = `(function(){try{var s=localStorage.getItem('sp-theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
