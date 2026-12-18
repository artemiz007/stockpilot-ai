import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CursorGlow } from "@/components/ui/cursor-glow";
import { NavigationProgress } from "@/components/ui/navigation-progress";
import { RouteChrome } from "@/components/ui/route-chrome";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { SplashScreen } from "@/components/ui/splash-screen";
import { CONSOLE_PATHS } from "@/lib/console-paths";

export const metadata: Metadata = {
  title: {
    default: "StockPilot AI — AI inventory & expiry management for food businesses",
    template: "StockPilot AI · %s",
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

// Runs before paint: keeps the saved light/dark choice, randomises the accent on
// public pages, and marks console routes so the public grid stays hidden there.
const THEME_INIT = `(function(){try{var r=document.documentElement;var accents=['emerald','indigo','ocean','rose','violet'];var p=location.pathname;var consolePaths=${JSON.stringify(CONSOLE_PATHS)};var inConsole=consolePaths.some(function(x){return p===x||p.indexOf(x+'/')===0;});r.setAttribute('data-console',inConsole?'true':'false');var t=localStorage.getItem('sp-theme');var d=t?t==='dark':true;r.classList.toggle('dark',d);if(inConsole){var a=localStorage.getItem('sp-accent');if(!a||accents.indexOf(a)<0){a='emerald';}r.setAttribute('data-accent',a);}else{r.setAttribute('data-accent',accents[Math.floor(Math.random()*accents.length)]);}}catch(e){}})();`;

// Hides the splash before the first paint on repeat visits or with reduced motion.
const SPLASH_INIT = `(function(){try{if(sessionStorage.getItem('sp-splash-seen')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('sp-splash-seen');}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        <script dangerouslySetInnerHTML={{ __html: SPLASH_INIT }} />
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
        <div className="site-grid" aria-hidden="true" />
        <RouteChrome />
        <NavigationProgress />
        <SplashScreen />
        <CursorGlow />
        <ScrollReveal />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
