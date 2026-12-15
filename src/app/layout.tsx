import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ClickRipple } from "@/components/ui/click-ripple";
import { CursorGlow } from "@/components/ui/cursor-glow";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

export const metadata: Metadata = {
  title: {
    default: "StockPilot AI — AI inventory & expiry management for food businesses",
    template: "%s · StockPilot AI",
  },
  description:
    "StockPilot AI tracks inventory, batches and expiry dates for groceries, restaurants and warehouses — with low-stock alerts, reorder suggestions, automated reports and an AI assistant that answers from your real data.",
  applicationName: "StockPilot AI",
  metadataBase: new URL("https://stockpilotai.trade"),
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
  themeColor: "#06080A",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var r=document.documentElement;var t=localStorage.getItem('sp-theme');var d=t?t==='dark':true;r.classList.toggle('dark',d);var a=localStorage.getItem('sp-accent');if(!a||['indigo','emerald','ocean','rose','violet'].indexOf(a)<0){a='emerald';}r.setAttribute('data-accent',a);}catch(e){}})();",
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        {/* Slow colour field. It sits behind the page and ignores the pointer. */}
        <div className="aurora" aria-hidden="true" />
        <CursorGlow />
        <ClickRipple />
        <ScrollReveal />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
