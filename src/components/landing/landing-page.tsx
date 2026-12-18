"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { ColdChainCanvas } from "@/components/landing/cold-chain-canvas";
import { PlanBuilder } from "@/components/marketing/plan-builder";
import { BrandBadge } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";

const HEADER_STATUS = [
  "FIFO ENGINE · READY",
  "EXPIRY RADAR · LIVE",
  "AI ASSISTANT · ONLINE",
  "LEDGER · SYNCED",
];

const LANDING_SECTIONS = [
  { id: "radar", label: "Expiry Radar & FIFO" },
  { id: "ai-sandbox", label: "AI Assistant" },
  { id: "capabilities", label: "Architecture" },
  { id: "pricing", label: "Pricing" },
  { id: "more-info", label: "More Info" },
] as const;

export type LandingPlan = {
  code: string;
  name: string;
  description: string;
  monthly_price: number;
  annual_price: number;
  currency: string;
  product_limit: number;
  staff_limit: number;
  trial_days: number;
  features: string[];
};

/* ------------------------------------------------------------------ data */

type HeroBatch = {
  id: string;
  name: string;
  qty: number;
  unit: string;
  days: number;
  unitCost: number;
  sku: string;
};

const INITIAL_HERO_BATCHES: HeroBatch[] = [
  { id: "B-904", name: "Fresh milk 1L", qty: 12, unit: "units", days: 2, unitCost: 7.5, sku: "DRY-MLK-01" },
  { id: "B-911", name: "Chicken breast", qty: 8, unit: "kg", days: 3, unitCost: 34.0, sku: "PLT-CHK-04" },
  { id: "B-919", name: "Yoghurt 500g", qty: 20, unit: "units", days: 5, unitCost: 6.25, sku: "DRY-YGH-02" },
];

type InventoryBatch = {
  sku: string;
  name: string;
  batch: string;
  qty: string;
  daysLeft: number;
  valueAed: number;
};

const INVENTORY_BATCHES: InventoryBatch[] = [
  { sku: "DRY-MLK-01", name: "Fresh milk 1L", batch: "B-904", qty: "12 units", daysLeft: 2, valueAed: 90 },
  { sku: "PLT-CHK-04", name: "Chicken breast", batch: "B-911", qty: "8 kg", daysLeft: 3, valueAed: 272 },
  { sku: "DRY-YGH-02", name: "Yoghurt 500g", batch: "B-919", qty: "20 units", daysLeft: 5, valueAed: 125 },
  { sku: "SEA-SLM-09", name: "Norwegian Salmon Fillet", batch: "B-922", qty: "14 kg", daysLeft: 6, valueAed: 1190 },
  { sku: "PRD-AVO-03", name: "Hass Avocados (Crate)", batch: "B-930", qty: "18 crates", daysLeft: 11, valueAed: 1503 },
  { sku: "DRY-CRM-08", name: "UHT Cooking Cream 1L", batch: "B-945", qty: "48 units", daysLeft: 24, valueAed: 768 },
];

const HORIZONS = [30, 14, 7, 3, 0];

type LedgerRow = {
  id: number;
  type: string;
  item: string;
  delta: string;
  actor: string;
  fresh?: boolean;
};

type AiQueryKey = "purchase" | "expiry" | "valuation" | "waste";

type AiQuery = {
  label: string;
  latency: string;
  rows: string;
  trace: string;
  summary: string;
  items: { name: string; action: string; meta: string }[];
};

const AI_QUERIES: Record<AiQueryKey, AiQuery> = {
  purchase: {
    label: '"What should I purchase tomorrow?"',
    latency: "Demo · 138ms",
    rows: "Sample data",
    trace: `tool  get_reorder_suggestions()
scope business_id = current workspace
mode  read-only
uses  current stock, minimums, usage history and supplier lead time`,
    summary: "3 items below reorder point — USD 1,240 estimated total purchase order for tomorrow morning delivery:",
    items: [
      { name: "Basmati rice 5kg", action: "Order 24 bags", meta: "1.2d cover left · USD 624" },
      { name: "Olive oil 1L (Extra Virgin)", action: "Order 18 bottles", meta: "1.5d cover left · USD 396" },
      { name: "Tomato paste 800g", action: "Order 30 tins", meta: "1.8d cover left · USD 220" },
    ],
  },
  expiry: {
    label: '"What expires this week?"',
    latency: "Demo · 112ms",
    rows: "Sample data",
    trace: `tool  list_expiring(within_days: 7)
scope business_id = current workspace
mode  read-only
returns active batches with batch code, quantity and days remaining`,
    summary: "3 active cold-room batches expire within the next 7 days (USD 487 total value at risk):",
    items: [
      { name: "Fresh milk 1L (Batch B-904)", action: "2 days left", meta: "12 units · Prioritize morning barista prep" },
      { name: "Chicken breast (Batch B-911)", action: "3 days left", meta: "8 kg · Route to grill marination today" },
      { name: "Yoghurt 500g (Batch B-919)", action: "5 days left", meta: "20 units · On pace for full consumption" },
    ],
  },
  valuation: {
    label: '"Break down stock value by category"',
    latency: "Demo · 164ms",
    rows: "Sample data",
    trace: `tool  get_stock_value()
scope business_id = current workspace
mode  read-only
returns inventory value grouped by product category`,
    summary: "Total active inventory valuation is USD 82,410:",
    items: [
      { name: "Proteins & Dairy", action: "USD 41,850", meta: "50.8% of total" },
      { name: "Dry Goods & Grains", action: "USD 24,320", meta: "29.5% of total" },
      { name: "Seafood & Frozen", action: "USD 16,240", meta: "19.7% of total" },
    ],
  },
  waste: {
    label: '"Which items had highest wastage last 14 days?"',
    latency: "Demo · 149ms",
    rows: "Sample data",
    trace: `tool  get_wastage(days: 14)
scope business_id = current workspace
mode  read-only
returns damaged and expired stock grouped by product`,
    summary: "Wastage dropped 38.4% vs prior period. Only 2 minor expiry events recorded in 14 days (USD 75 total):",
    items: [
      { name: "Baby Spinach 250g", action: "3 packs · USD 45", meta: "Expired before use" },
      { name: "Fresh Coriander Bunch", action: "10 bunches · USD 30", meta: "Expired before use" },
      { name: "All Proteins & Dairy", action: "USD 0", meta: "No wastage recorded in this group" },
    ],
  },
};

const BENTO_CARDS = [
  {
    title: "Expiry Monitoring",
    body: "Batch-level shelf-life tracking with automated 30d, 14d, 7d, 3d, and 0d alert windows so perishables move before they expire.",
    iconWrap: "bg-amber-500/10 border-amber-500/25 text-amber-400",
    footer: "text-amber-300",
    left: "Batch granularity",
    right: "Per-batch alerts",
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    ),
  },
  {
    title: "Low-Stock Detection",
    body: "Per-product minimum stock levels and lead-time demand help you reorder before a busy service—without automatic purchase orders.",
    iconWrap: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
    footer: "text-emerald-400",
    left: "Minimum stock levels",
    right: "Lead-time aware",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />,
  },
  {
    title: "Read-Only AI Assistant",
    body: "Ask questions in plain language. The assistant reads your stock through read-only tools for low stock, expiry, wastage, valuation and reorder suggestions.",
    iconWrap: "bg-sky-500/10 border-sky-500/25 text-sky-400",
    footer: "text-sky-300",
    left: "No write access",
    right: "Answers from your data",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
      />
    ),
  },
  {
    title: "Reorder Suggestions",
    body: "Purchase order drafts based on current stock, minimums, usage history and supplier lead time—with an estimated USD cost. Nothing is ordered until you approve it.",
    iconWrap: "bg-purple-500/10 border-purple-500/25 text-purple-400",
    footer: "text-purple-300",
    left: "Draft purchase orders",
    right: "Estimated USD cost",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
      />
    ),
  },
  {
    title: "Immutable Batch Ledger",
    body: "Every delivery, sale, issue, adjustment, damage and expiry entry goes into an append-only ledger with a user and timestamp. Database triggers block edits and deletes.",
    iconWrap: "bg-rose-500/10 border-rose-500/25 text-rose-400",
    footer: "text-rose-300",
    left: "Append-only log",
    right: "Full history",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"
      />
    ),
  },
  {
    title: "WhatsApp & Email Digests",
    body: "Scheduled alert digests and reports delivered by email and WhatsApp—no app login required to read them.",
    iconWrap: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
    footer: "text-emerald-400",
    left: "Scheduled digests",
    right: "WhatsApp + email",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
      />
    ),
  },
];

const CHECK_ICON = (
  <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

/* ------------------------------------------------------------ small parts */

function formatAmount(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
}

function savingPercent(monthly: number, annual: number) {
  if (!monthly || !annual) return 0;
  const full = monthly * 12;
  if (full <= 0) return 0;
  return Math.max(0, Math.round(((full - annual) / full) * 100));
}

/** Counts from the old price to the new price in a short eased step. */
function AnimatedPrice({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    const start = performance.now();
    const duration = 320;
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round((from + (value - from) * eased) * 100) / 100;
      shownRef.current = next;
      setShown(next);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className={className}>{formatAmount(shown)}</span>;
}

function ledgerBadgeClass(type: string) {
  if (type.includes("RECEIVE")) return "text-emerald-400 bg-emerald-500/15 border-emerald-500/30";
  if (type.includes("ISSUE")) return "text-amber-300 bg-amber-500/15 border-amber-500/30";
  return "text-sky-300 bg-sky-500/15 border-sky-500/30";
}

/* ---------------------------------------------------------------- page */

export function LandingPage({ plans, signedIn = false }: { plans: LandingPlan[]; signedIn?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const tiltCardRef = useRef<HTMLDivElement>(null);
  const tiltSheenRef = useRef<HTMLDivElement>(null);

  const [heroRevealed, setHeroRevealed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const lastScrollY = useRef(0);

  // Hero FIFO simulation
  const [heroBatches, setHeroBatches] = useState<HeroBatch[]>(() => INITIAL_HERO_BATCHES.map((b) => ({ ...b })));
  const [ledgerEvent, setLedgerEvent] = useState("LEDGER #8841: Ready for dispatch");
  const [fifoStatus, setFifoStatus] = useState("Ready to dispatch oldest");
  const ledgerSequence = useRef(8842);

  // Expiry radar
  const [horizon, setHorizon] = useState(7);

  // Audit ledger stream
  const ledgerId = useRef(4);
  const [ledgerRows, setLedgerRows] = useState<LedgerRow[]>([
    { id: 1, type: "RECEIVED", item: "Basmati rice 5kg (B-951)", delta: "+40 bags", actor: "Receiver #01 · 06:14" },
    { id: 2, type: "ISSUED", item: "Chicken breast (B-911)", delta: "-4 kg", actor: "Chef Tariq · 09:42" },
    { id: 3, type: "ALERT_SENT", item: "Fresh milk 1L (2d expiry)", delta: "WhatsApp", actor: "System Cron · 07:00" },
  ]);

  // AI sandbox
  const [aiKey, setAiKey] = useState<AiQueryKey>("purchase");

  // Pricing
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");


  /* ---------------------------------------------------------- effects */

  useEffect(() => {
    const timer = window.setTimeout(() => setHeroRevealed(true), 120);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const elements = Array.from(root.querySelectorAll<HTMLElement>(".scroll-reveal"));
    if (!("IntersectionObserver" in window)) {
      elements.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("is-visible");
        });
      },
      { threshold: 0.12 },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  /* ---------------------------------------------------------- handlers */

  const simulateFifoIssue = () => {
    const target = heroBatches.find((b) => b.qty > 0);
    if (!target) {
      resetHeroFifo();
      return;
    }

    const deduct = Math.min(4, target.qty);
    setHeroBatches((prev) => prev.map((b) => (b.id === target.id ? { ...b, qty: b.qty - deduct } : b)));
    ledgerSequence.current += 1;

    setLedgerEvent(`LEDGER #${ledgerSequence.current}: FIFO -${deduct} ${target.unit} ${target.name} (${target.id})`);
    setFifoStatus(`Dispatched ${deduct} ${target.unit} from ${target.id}`);

    ledgerId.current += 1;
    const row: LedgerRow = {
      id: ledgerId.current,
      type: "ISSUED",
      item: `${target.name} (${target.id})`,
      delta: `-${deduct} ${target.unit}`,
      actor: "Chef Tariq · Station 2",
      fresh: true,
    };
    setLedgerRows((prev) => [row, ...prev]);
  };

  const resetHeroFifo = () => {
    setHeroBatches(INITIAL_HERO_BATCHES.map((b) => ({ ...b })));
    setLedgerEvent(`LEDGER #${ledgerSequence.current}: State restored`);
  };

  const handleTiltMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = tiltCardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -5.5;
    const rotateY = ((x - centerX) / centerX) * 6.5;
    card.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
    if (tiltSheenRef.current) {
      tiltSheenRef.current.style.setProperty("--mouse-x", `${x}px`);
      tiltSheenRef.current.style.setProperty("--mouse-y", `${y}px`);
    }
  };

  const handleTiltLeave = () => {
    if (tiltCardRef.current) tiltCardRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
  };

  const handleBentoMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--bx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--by", `${e.clientY - rect.top}px`);
  };

  /* ---------------------------------------------------------- derived */

  const totalUnits = heroBatches.reduce((acc, b) => acc + b.qty, 0);
  const activeHeroBatches = heroBatches.filter((b) => b.qty > 0);
  const activeCount = activeHeroBatches.length;
  const atRiskValue = activeHeroBatches.reduce((acc, b) => acc + Math.round(b.qty * b.unitCost * 7.6), 0);
  const valuation = 82410 - (40 - totalUnits) * 28;
  const nextFifoId = activeHeroBatches[0]?.id;

  const radarBatches: InventoryBatch[] =
    horizon === 0
      ? [{ sku: "EXP-GUARD-00", name: "Expired stock flagged for review", batch: "0d", qty: "Review now", daysLeft: 0, valueAed: 0 }]
      : INVENTORY_BATCHES.filter((item) => item.daysLeft <= horizon);
  const radarTotal = radarBatches.reduce((acc, i) => acc + i.valueAed, 0);
  const radarTitle =
    horizon === 0
      ? "0-Day Expiry Gate (Expired Stock Flagged)"
      : `${horizon}-Day Action Window (USD ${radarTotal.toLocaleString()} Monitored)`;

  const [showBackToTop, setShowBackToTop] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [railVisible, setRailVisible] = useState(false);
  const railTimer = useRef<number | null>(null);
  const [statusIndex, setStatusIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setStatusIndex((index) => (index + 1) % HEADER_STATUS.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);
  function revealRail() {
    setRailVisible(true);
    if (railTimer.current) window.clearTimeout(railTimer.current);
    railTimer.current = window.setTimeout(() => setRailVisible(false), 1800);
  }
  function keepRailVisible() {
    if (railTimer.current) window.clearTimeout(railTimer.current);
    setRailVisible(true);
  }
  function hideRailSoon() {
    if (railTimer.current) window.clearTimeout(railTimer.current);
    railTimer.current = window.setTimeout(() => setRailVisible(false), 1200);
  }
  useEffect(() => {
    setHeaderHidden(false);
  }, [mobileMenuOpen]);

  useEffect(() => {
    function onScroll() {
      const y = Math.max(0, window.scrollY);
      const last = lastScrollY.current;
      if (Math.abs(y - last) > 6) {
        setHeaderHidden(y > 80 && y > last);
        lastScrollY.current = y;
      }
      setShowBackToTop(y > 480);
      revealRail();
      let current: string | null = null;
      for (const section of LANDING_SECTIONS) {
        const el = document.getElementById(section.id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.35) {
          current = section.id;
        }
      }
      setActiveSection(current);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (railTimer.current) window.clearTimeout(railTimer.current);
    };
  }, []);

  function backToHome() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }

  function jumpToSection(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  const activeAi = AI_QUERIES[aiKey];

  const defaultPlan = plans.find((p) => p.code === "business") ?? plans[0];
  const defaultTrialDays = defaultPlan?.trial_days ?? 14;
  const topSaving = plans.length ? Math.max(...plans.map((p) => savingPercent(p.monthly_price, p.annual_price))) : 0;

  /* ---------------------------------------------------------- render */

  return (
    <div ref={rootRef} className="stockpilot-landing min-h-screen antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
      {/* TOP NAVIGATION BAR */}
      <header
        className={`landing-header fixed top-0 inset-x-0 z-50 transition-all duration-300 border-b border-white/[0.06] backdrop-blur-xl${headerHidden && !mobileMenuOpen ? " landing-header-hidden" : ""}`}
      >
        <div className="landing-container h-16 sm:h-18 flex items-center justify-between">
          <Link href="/" className="flex shrink-0 items-center gap-3 group whitespace-nowrap">
            <span className="inline-flex shrink-0 transition-transform duration-500 group-hover:scale-105">
              <BrandBadge className="h-9 w-9" />
            </span>
            <div className="flex flex-col">
              <span className="font-display font-bold text-base sm:text-lg tracking-tight text-white leading-none">
                StockPilot <span className="text-emerald-400">AI</span>
              </span>
              <span className="font-mono text-[10px] tracking-widest uppercase text-slate-400 mt-0.5">
                Cold-Chain OS
              </span>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a href="#radar" className="whitespace-nowrap hover:text-emerald-400 transition-colors">
              Expiry Radar &amp; FIFO
            </a>
            <a href="#ai-sandbox" className="whitespace-nowrap hover:text-emerald-400 transition-colors">
              AI Assistant
            </a>
            <a href="#capabilities" className="whitespace-nowrap hover:text-emerald-400 transition-colors">
              Architecture
            </a>
            <a href="#pricing" className="whitespace-nowrap hover:text-emerald-400 transition-colors">
              Pricing
            </a>
            <a href="#more-info" className="whitespace-nowrap hover:text-emerald-400 transition-colors">
              More Info
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-slate-300 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              <span key={statusIndex} className="header-status-swap w-[21ch]">
                {HEADER_STATUS[statusIndex]}
              </span>
            </div>
            <ThemeToggle />
            {signedIn ? (
              <Link
                href="/dashboard"
                className="hidden sm:inline-flex shrink-0 whitespace-nowrap items-center justify-center px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm shadow-lg shadow-emerald-500/25 transition-all active:scale-95"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden sm:inline-flex shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="hidden sm:inline-flex shrink-0 whitespace-nowrap items-center justify-center px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm shadow-lg shadow-emerald-500/25 transition-all active:scale-95"
                >
                  Start Free Trial
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-controls="landing-mobile-menu"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className="xl:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-200 hover:text-white"
            >
              {mobileMenuOpen ? (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            id="landing-mobile-menu"
            className="landing-mobile-menu xl:hidden border-t border-white/[0.06] backdrop-blur-xl"
          >
            <nav
              aria-label="Mobile"
              className="landing-container py-4 flex flex-col gap-1 text-sm font-medium text-slate-200"
            >
              {[
                ["#radar", "Expiry Radar & FIFO"],
                ["#ai-sandbox", "AI Assistant"],
                ["#capabilities", "Architecture"],
                ["#pricing", "Pricing"],
                ["#custom-plan", "Custom plan"],
                ["#more-info", "More Info"],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 hover:bg-white/[0.06] hover:text-emerald-300"
                >
                  {label}
                </a>
              ))}
              <div className="mt-3 pt-3 border-t border-white/[0.08] flex flex-col gap-2 sm:hidden">
                {signedIn ? (
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 text-center hover:bg-emerald-400"
                  >
                    Open Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="rounded-xl px-3 py-2.5 text-center text-sm font-semibold text-slate-200 hover:bg-white/[0.06]"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 text-center hover:bg-emerald-400"
                    >
                      Start Free Trial
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section className="relative min-h-screen pt-24 pb-16 sm:pt-28 sm:pb-24 flex items-center overflow-hidden border-b border-white/[0.06]">
        <ColdChainCanvas />

        <div className="hero-glow absolute inset-0 pointer-events-none z-0" />
        <div className="hero-fade absolute inset-x-0 bottom-0 h-36 pointer-events-none z-0" />

        <div className="relative z-10 landing-container w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left column */}
            <div className={`lg:col-span-6 space-y-6 sm:space-y-7 ${heroRevealed ? "reveal-active" : ""}`}>
              <div className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 backdrop-blur-md">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                <span className="font-mono text-[11px] sm:text-xs font-medium text-emerald-300 tracking-wide">
                  FIFO EXPIRY CONTROL · BUILT FOR FOOD STOCK
                </span>
              </div>

              <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[3.55rem] tracking-tight text-white leading-[1.07]">
                <span className="reveal-mask">
                  <span className="reveal-line" style={{ transitionDelay: "80ms" }}>
                    Stop counting
                  </span>
                </span>
                <br />
                <span className="reveal-mask">
                  <span className="reveal-line text-slate-300" style={{ transitionDelay: "190ms" }}>
                    stock.
                  </span>
                </span>{" "}
                <span className="reveal-mask">
                  <span
                    className="hero-gradient-text reveal-line bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent"
                    style={{ transitionDelay: "310ms" }}
                  >
                    Start knowing it.
                  </span>
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300/90 max-w-xl leading-relaxed font-normal">
                AI inventory &amp; expiry tracking for cloud kitchens, restaurants, specialty grocers and cold warehouses.
                Track batches in FIFO order, get alerts before stock expires, and ask questions about your live stock in plain
                English.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                <Link
                  href={signedIn ? "/dashboard" : "/register"}
                  className="group relative inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm sm:text-base shadow-xl shadow-emerald-500/25 transition-all active:scale-[0.98]"
                >
                  <span>{signedIn ? "Open Dashboard" : "Start Free Trial"}</span>
                                      <svg
                      className="w-4 h-4 transition-transform group-hover:translate-x-1"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                </Link>

                <a
                  href="#ai-sandbox"
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-white font-semibold text-sm sm:text-base backdrop-blur-md transition-all"
                >
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span>Try the AI Sandbox</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/[0.08] max-w-lg">
                <div>
                  <div className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums">5</div>
                  <div className="text-xs text-slate-400 mt-0.5">Expiry Alert Stages</div>
                </div>
                <div>
                  <div className="font-mono text-lg sm:text-xl font-bold text-emerald-400 tabular-nums">FIFO</div>
                  <div className="text-xs text-slate-400 mt-0.5">Batch Traceability</div>
                </div>
                <div>
                  <div className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums">Read-only</div>
                  <div className="text-xs text-slate-400 mt-0.5">AI Data Access</div>
                </div>
              </div>
            </div>

            {/* Right column: 3D command center preview */}
            <div className="lg:col-span-6 tilt-stage">
              <div
                ref={tiltCardRef}
                onMouseMove={handleTiltMove}
                onMouseLeave={handleTiltLeave}
                className="tilt-card carbon-glass rounded-3xl p-4 sm:p-6"
              >
                <div ref={tiltSheenRef} className="tilt-sheen" />

                <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/[0.08]">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                    <div className="ml-2 px-3 py-1 rounded-lg bg-black/50 border border-white/[0.07] font-mono text-[11px] text-slate-300 flex items-center gap-2">
                      <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        />
                      </svg>
                      <span>stockpilotai.trade/dashboard</span>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                    DEMO · SAMPLE DATA
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5 mb-5">
                  <div className="p-3 sm:p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
                    <div className="text-[11px] text-slate-400 font-medium">Stock Valuation</div>
                    <div className="font-mono text-base sm:text-xl font-bold text-white tabular-nums mt-1">
                      USD {valuation.toLocaleString()}
                    </div>
                    <div className="font-mono text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                      <span>Batch-level value</span>
                    </div>
                  </div>

                  <div className="p-3 sm:p-3.5 rounded-2xl bg-amber-500/[0.06] border border-amber-500/20">
                    <div className="text-[11px] text-amber-200/80 font-medium">7-Day Expiry Risk</div>
                    <div className="font-mono text-base sm:text-xl font-bold text-amber-400 tabular-nums mt-1">
                      USD {(activeCount === 0 ? 0 : Math.max(atRiskValue, 0)).toLocaleString()}
                    </div>
                    <div className="font-mono text-[10px] text-amber-300/90 mt-1">
                      {activeCount} batch{activeCount === 1 ? "" : "es"} flagged
                    </div>
                  </div>

                  <div className="p-3 sm:p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
                    <div className="text-[11px] text-slate-400 font-medium">FIFO Queue</div>
                    <div className="font-mono text-base sm:text-xl font-bold text-emerald-400 tabular-nums mt-1">
                      {totalUnits} <span className="text-xs font-normal text-slate-400">units</span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 mt-1">Auto-prioritized</div>
                  </div>
                </div>

                <div className="space-y-2.5 mb-4">
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="font-mono uppercase tracking-wider text-slate-400 text-[11px]">
                      Priority Expiry Queue (FIFO Order)
                    </span>
                    <span className="font-mono text-[11px] text-emerald-400">{fifoStatus}</span>
                  </div>

                  <div className="space-y-2">
                    {heroBatches.map((b) => {
                      const isNextFifo = b.id === nextFifoId;
                      const urgencyColor =
                        b.qty === 0
                          ? "border-white/[0.05] bg-white/[0.01] opacity-45"
                          : b.days <= 2
                            ? "border-rose-500/35 bg-rose-500/[0.07]"
                            : b.days <= 3
                              ? "border-amber-500/35 bg-amber-500/[0.07]"
                              : "border-emerald-500/25 bg-emerald-500/[0.05]";
                      const badgeColor =
                        b.qty === 0
                          ? "bg-slate-800 text-slate-400"
                          : b.days <= 2
                            ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                            : b.days <= 3
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30";

                      return (
                        <div
                          key={b.id}
                          className={`flex items-center justify-between p-3 rounded-2xl border ${urgencyColor} transition-all duration-300`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-black/50 border border-white/[0.08] flex items-center justify-center font-mono text-[11px] text-slate-300 shrink-0">
                              {b.id}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm text-white truncate">{b.name}</span>
                                {isNextFifo && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-mono text-[9px] font-bold uppercase">
                                    FIFO NEXT
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {b.sku} · <span className="text-slate-200 font-semibold">{b.qty} {b.unit}</span> remaining
                              </div>
                            </div>
                          </div>
                          <span className={`font-mono text-xs font-semibold px-2.5 py-1 rounded-lg shrink-0 ${badgeColor}`}>
                            {b.qty === 0 ? "DEPLETED" : `${b.days} days`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-2 text-xs text-slate-400 font-mono min-w-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 mt-1 sm:mt-0" aria-hidden="true" />
                    <span className="min-w-0 break-words">{ledgerEvent}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={resetHeroFifo}
                      className="px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-mono text-slate-300 transition-colors"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={simulateFifoIssue}
                      className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs font-mono shadow-lg shadow-emerald-500/20 transition-all active:scale-95 flex items-center justify-center gap-1.5"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      <span>Simulate FIFO Issue</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: EXPIRY RADAR & FIFO BATCH ENGINE */}
      <section id="radar" className="relative scroll-mt-24 py-20 sm:py-28 border-b border-white/[0.06] telemetry-grid">
        <div className="landing-container">
          <div className="scroll-reveal max-w-3xl mb-12 sm:mb-16">
            <div className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-3">
              01 // Proactive Spoilage Interception
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight">
              Multi-stage expiry radar. <span className="text-slate-400">Zero alert fatigue.</span>
            </h2>
            <p className="text-slate-300/85 text-base sm:text-lg mt-4 leading-relaxed">
              Scrub across StockPilot’s alert horizons (
              <span className="font-mono text-emerald-400">30d → 14d → 7d → 3d → 0d</span>) to inspect how batches escalate,
              alerts are deduplicated per batch and threshold, and First-In, First-Out dispatch stays clear.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Horizon scrubber card */}
            <div className="scroll-reveal lg:col-span-7 carbon-glass rounded-3xl p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <span className="font-mono text-xs text-slate-400 uppercase tracking-wider">Threshold Horizon Inspector · Sample data</span>
                  <h3 key={horizon} className="horizon-panel font-display font-bold text-xl sm:text-2xl text-white mt-1">{radarTitle}</h3>
                </div>
                <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/25">
                  <span className="font-mono font-bold text-sm text-amber-400">{horizon}D</span>
                </div>
              </div>

              <div
                className="grid grid-cols-5 gap-2 p-1.5 rounded-2xl bg-black/50 border border-white/[0.07] mb-6"
                role="group"
                aria-label="Expiry horizon"
              >
                {HORIZONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={horizon === d}
                    onClick={() => setHorizon(d)}
                    className={`py-2.5 rounded-xl font-mono text-xs sm:text-sm transition-all ${
                      horizon === d
                        ? "font-bold bg-emerald-500 text-slate-950 shadow-md"
                        : "font-semibold text-slate-400 hover:text-white"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>

              <div key={horizon} className="horizon-panel space-y-3 mb-6" aria-live="polite">
                {radarBatches.map((item) => {
                  const pillClass =
                    item.daysLeft === 0
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                      : item.daysLeft <= 3
                        ? "bg-rose-500/20 text-rose-300 border-rose-500/30"
                        : item.daysLeft <= 7
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                          : "bg-sky-500/20 text-sky-300 border-sky-500/30";
                  return (
                    <div
                      key={`${item.sku}-${item.batch}`}
                      className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-white">{item.name}</span>
                          <span className="font-mono text-[11px] text-slate-400">{item.batch}</span>
                        </div>
                        <div className="font-mono text-xs text-slate-400 mt-0.5">
                          {item.sku} · {item.qty} · Valued USD {item.valueAed.toLocaleString()}
                        </div>
                      </div>
                      <span className={`font-mono text-xs font-semibold px-2.5 py-1 rounded-lg border ${pillClass}`}>
                        {item.daysLeft === 0 ? "REVIEW" : `${item.daysLeft}d left`}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                    <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white">Deduplicated Alert Engine Active</div>
                    <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                      Daily digest uses your local timezone · WhatsApp + email
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.05] text-slate-300 self-start sm:self-center">
                  One alert per threshold
                </span>
              </div>
            </div>

            {/* Audit ledger visualizer */}
            <div className="scroll-reveal lg:col-span-5 carbon-glass rounded-3xl p-5 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-xs uppercase tracking-wider text-emerald-400">Immutable Audit Ledger</span>
                  <span className="font-mono text-[11px] text-slate-400">APPEND-ONLY · SAMPLE DATA</span>
                </div>
                <h3 className="font-display font-bold text-xl text-white mb-2">Every gram &amp; unit accounted for.</h3>
                <p className="text-sm text-slate-400 leading-relaxed mb-5">
                  Stock movements never overwrite history. Deliveries, issues, sales, adjustments, damage and expiry write
                  append-only ledgers with user and time attribution.
                </p>

                <div className="space-y-2.5 max-h-[310px] overflow-y-auto pr-1">
                  {ledgerRows.map((row) => (
                    <div
                      key={row.id}
                      className={`p-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] flex items-center justify-between gap-2 ${
                        row.fresh ? "ledger-new" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${ledgerBadgeClass(row.type)}`}
                          >
                            {row.type}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">{row.item}</span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 mt-1">{row.actor}</div>
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-200 shrink-0">{row.delta}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between">
                <span className="text-xs text-slate-400">Try the FIFO simulation:</span>
                <button
                  type="button"
                  onClick={simulateFifoIssue}
                  className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-emerald-500 hover:text-slate-950 border border-white/[0.1] text-xs font-mono font-semibold text-emerald-300 transition-all"
                >
                  + Issue Oldest Batch
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: AI INVENTORY ASSISTANT SANDBOX */}
      <section id="ai-sandbox" className="relative scroll-mt-24 py-20 sm:py-28 border-b border-white/[0.06]">
        <div className="hero-glow-secondary absolute inset-0 pointer-events-none" />

        <div className="relative landing-container">
          <div className="scroll-reveal text-center max-w-3xl mx-auto mb-12 sm:mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] font-mono text-xs text-emerald-400 mb-4">
              <span>02 // GUARDED READ-ONLY AI COPILOT</span>
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight">
              Ask your stock anything. <span className="text-emerald-400">Grounded in your data.</span>
            </h2>
            <p className="text-slate-300/85 text-base sm:text-lg mt-4">
              Our AI assistant reads your live stock data through read-only tools—it cannot change records or create orders.
              Click a prompt below to inspect a sample trace.
            </p>
          </div>

          <div className="scroll-reveal max-w-5xl mx-auto carbon-glass rounded-3xl overflow-hidden border border-white/[0.1]">
            <div className="px-5 sm:px-7 py-4 bg-black/50 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                  <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">StockPilot Copilot · Read-Only Sandbox</div>
                  <div className="font-mono text-[11px] text-slate-400">
                    READ-ONLY TOOLS · SAMPLE WORKSPACE: CENTRAL_KITCHEN_01
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/25 font-mono text-[11px] text-emerald-300">
                  READ-ONLY TOOLS
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-7 border-b border-white/[0.06] bg-white/[0.01]">
              <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-3">
                Pick a sample question:
              </div>
              <div className="flex flex-wrap gap-2.5">
                {(Object.keys(AI_QUERIES) as AiQueryKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={aiKey === key}
                    onClick={() => setAiKey(key)}
                    className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm transition-all text-left ${
                      aiKey === key
                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-200 font-semibold shadow-sm"
                        : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.09] text-slate-300 font-medium"
                    }`}
                  >
                    {AI_QUERIES[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 p-5 sm:p-7 bg-black/40 border-b lg:border-b-0 lg:border-r border-white/[0.07] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                      Read-Only Tool Trace · Demo
                    </span>
                    <span className="font-mono text-[11px] text-emerald-400">{activeAi.latency}</span>
                  </div>
                  <pre className="code-panel font-mono text-xs text-emerald-300/95 p-4 rounded-2xl border border-white/[0.06] overflow-x-auto leading-relaxed whitespace-pre-wrap">
                    {activeAi.trace}
                  </pre>
                </div>
                <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between font-mono text-[11px] text-slate-400">
                  <span>Write access: none</span>
                  <span>{activeAi.rows}</span>
                </div>
              </div>

              <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="font-mono text-xs text-slate-300">Sample AI Response</span>
                  </div>

                  <div className="space-y-4" aria-live="polite">
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed font-medium">{activeAi.summary}</p>
                    <div className="space-y-2.5">
                      {activeAi.items.map((item) => (
                        <div
                          key={item.name}
                          className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-semibold text-sm text-white">{item.name}</div>
                            <div className="font-mono text-xs text-slate-400 mt-0.5">{item.meta}</div>
                          </div>
                          <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 self-start sm:self-center">
                            {item.action}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: CAPABILITIES BENTO GRID */}
      <section id="capabilities" className="relative scroll-mt-24 py-20 sm:py-28 border-b border-white/[0.06]">
        <div className="landing-container">
          <div className="scroll-reveal max-w-3xl mb-12 sm:mb-16">
            <div className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-3">
              03 // Full-Stack Inventory Control
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight">
              Built for high-velocity kitchens &amp; cold storage.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {BENTO_CARDS.map((card) => (
              <div
                key={card.title}
                onMouseMove={handleBentoMove}
                className="scroll-reveal hover-3d bento-card rounded-3xl p-6 sm:p-7"
              >
                <div
                  className={`w-11 h-11 rounded-2xl border flex items-center justify-center mb-5 ${card.iconWrap}`}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    {card.icon}
                  </svg>
                </div>
                <h3 className="font-display font-bold text-xl text-white mb-2">{card.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{card.body}</p>
                <div
                  className={`mt-5 pt-4 border-t border-white/[0.06] font-mono text-xs flex items-center justify-between ${card.footer}`}
                >
                  <span>{card.left}</span>
                  <span>{card.right}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: PRICING */}
      <section id="pricing" className="relative scroll-mt-24 py-20 sm:py-28">
        <div className="landing-container">
          <div className="scroll-reveal text-center max-w-3xl mx-auto mb-12">
            <div className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-3">
              04 // Transparent Pricing
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight">
              Start free for {defaultTrialDays} days. <span className="text-slate-400">Scale as you grow.</span>
            </h2>
            <p className="text-slate-300/85 text-base sm:text-lg mt-4">
              Prices exclude VAT. No hidden onboarding fees. Switch plans or cancel anytime.
            </p>

            <div className="inline-flex items-center gap-3 p-1.5 rounded-2xl bg-white/[0.04] border border-white/[0.09] mt-8">
              <button
                type="button"
                aria-pressed={cycle === "monthly"}
                onClick={() => setCycle("monthly")}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  cycle === "monthly" ? "bg-emerald-500 text-slate-950 shadow-md" : "text-slate-300 hover:text-white"
                }`}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                aria-pressed={cycle === "annual"}
                onClick={() => setCycle("annual")}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 ${
                  cycle === "annual" ? "bg-emerald-500 text-slate-950 shadow-md" : "text-slate-300 hover:text-white"
                }`}
              >
                <span>Annual Billing</span>
                {topSaving > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-mono text-[11px]">
                    -{topSaving}%
                  </span>
                )}
              </button>
            </div>

            <div className="mt-5">
              <a
                href="#custom-plan"
                className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                Need a different mix? Build a custom plan
                <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>

          {plans.length === 0 ? (
            <div className="carbon-glass rounded-3xl p-8 text-center text-sm text-slate-300">
              Current plans are not available here right now.{" "}
              <Link href="/pricing" className="text-emerald-400 underline underline-offset-4">
                View pricing
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch">
              {plans.map((plan) => {
                const highlighted = plan.code === "business";
                const saving = savingPercent(plan.monthly_price, plan.annual_price);
                const price = cycle === "annual" ? plan.annual_price / 12 : plan.monthly_price;
                const sub =
                  cycle === "annual"
                    ? `Billed ${plan.currency} ${formatAmount(plan.annual_price)} annually${saving > 0 ? ` (Save ${saving}%)` : ""}`
                    : `Billed monthly · ${plan.trial_days}-day free trial`;
                const limit =
                  plan.product_limit > 0
                    ? `Up to ${plan.product_limit.toLocaleString("en-US")} products`
                    : `${plan.staff_limit} staff`;

                return (
                  <div
                    key={plan.code}
                    className={`scroll-reveal hover-3d relative rounded-3xl p-7 sm:p-8 flex flex-col justify-between ${
                      highlighted
                        ? "pricing-featured border-2 border-emerald-500/60 shadow-2xl shadow-emerald-500/15"
                        : "carbon-glass"
                    }`}
                  >
                    {highlighted && (
                      <div className="absolute -top-3.5 right-6 px-3.5 py-1 rounded-full bg-emerald-500 text-slate-950 font-mono text-[11px] font-bold tracking-wider uppercase shadow-lg">
                        Most Popular
                      </div>
                    )}

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <span className="font-display font-bold text-xl text-white">{plan.name}</span>
                        <span className={`font-mono text-xs ${highlighted ? "text-emerald-300" : "text-slate-400"}`}>
                          {limit}
                        </span>
                      </div>
                      <p className={`text-sm mb-6 ${highlighted ? "text-slate-300/90" : "text-slate-400"}`}>
                        {plan.description}
                      </p>
                      <div className="flex items-baseline gap-1.5 mb-2">
                        <span className={`font-mono text-sm ${highlighted ? "text-emerald-300" : "text-slate-400"}`}>
                          {plan.currency}
                        </span>
                        <AnimatedPrice
                          value={price}
                          className="font-mono text-4xl sm:text-5xl font-bold text-white tabular-nums"
                        />
                        <span className={`font-mono text-xs ${highlighted ? "text-slate-300" : "text-slate-400"}`}>
                          / month
                        </span>
                      </div>
                      <div
                        className={`font-mono text-xs mb-7 ${
                          highlighted
                            ? "text-emerald-300/80"
                            : cycle === "annual"
                              ? "text-slate-400"
                              : "text-slate-500"
                        }`}
                      >
                        {sub}
                      </div>

                      <ul className={`space-y-3.5 text-sm mb-8 ${highlighted ? "text-slate-200" : "text-slate-300"}`}>
                        {plan.features.map((feature) => (
                          <li key={feature} className="flex items-center gap-2.5">
                            {CHECK_ICON}
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      href={signedIn ? "/dashboard" : `/register?plan=${plan.code}`}
                      className={`w-full py-3.5 rounded-2xl text-sm transition-all text-center ${
                        highlighted
                          ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-xl shadow-emerald-500/25 active:scale-[0.98]"
                          : "bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white font-semibold"
                      }`}
                    >
                      {signedIn ? "Open Dashboard" : `Start ${plan.trial_days}-Day Free Trial`}
                    </Link>
                  </div>
                );
              })}
            </div>
          )}

          <div id="custom-plan" className="scroll-reveal scroll-mt-28 mt-16 sm:mt-20">
            <div className="carbon-glass rounded-3xl p-6 sm:p-8 lg:p-10">
              <div className="max-w-3xl">
                <div className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-3">
                  Custom plan · Build your own
                </div>
                <h3 className="font-display font-bold text-2xl sm:text-3xl lg:text-4xl text-white tracking-tight">
                  Build a plan around your business.
                </h3>
                <p className="mt-3 text-sm sm:text-base text-slate-300/85 leading-relaxed">
                  Track more products, add more staff seats, pick only the features you use and choose how long you want to pay.
                  The price updates as you change it. We confirm every quote in writing before anything is charged.
                </p>
              </div>
              <div className="mt-7">
                <PlanBuilder />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MORE INFO */}
      <section id="more-info" className="relative scroll-mt-24 py-20 sm:py-28 border-b border-white/[0.06]">
        <div className="landing-container">
          <div className="scroll-reveal max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">
              More Info
            </span>
            <h2 className="mt-3 font-display font-bold text-2xl sm:text-3xl lg:text-4xl text-white tracking-tight">
              Go deeper on features, pricing and support.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300/85 leading-relaxed">
              The pages below cover the full product, plans, company and help topics in more detail.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["/features", "Features", "See every tool in StockPilot AI, from expiry alerts to reports and team access."],
              ["/pricing", "Pricing", "Compare plans, check limits and pick the plan that fits your business."],
              ["/about", "About", "Learn who built StockPilot AI and why."],
              ["/help", "Help", "Read guides and answers for setting up and using StockPilot AI."],
              ["/faq", "FAQ", "Find answers to common questions about the product, billing and data."],
              ["/contact", "Contact", "Send a message to the team."],
            ].map(([href, label, description]) => (
              <Link
                key={href}
                href={href}
                className="hover-3d group rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 transition-colors hover:border-emerald-400/40 hover:bg-white/[0.04]"
              >
                <span className="flex items-center justify-between gap-3 font-display font-bold text-base text-white">
                  {label}
                  <svg
                    className="w-4 h-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
                <span className="mt-2 block text-sm text-slate-300/80 leading-relaxed">
                  {description}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="landing-footer border-t border-white/[0.06] py-12">
        <div className="landing-container flex flex-col gap-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-center gap-3">
              <BrandBadge className="h-7 w-7" />
              <span className="font-display font-bold text-white">StockPilot AI</span>
              <span className="font-mono text-xs text-slate-500">· stockpilotai.trade</span>
            </div>
            <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-300">
              <Link href="/refunds" className="hover:text-emerald-400 transition-colors">Refund policy</Link>
              <Link href="/privacy" className="hover:text-emerald-400 transition-colors">Privacy policy</Link>
              <Link href="/terms" className="hover:text-emerald-400 transition-colors">Terms of service</Link>
            </nav>
          </div>
          <div className="border-t border-white/[0.06] pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="font-mono text-xs text-slate-500">© {new Date().getFullYear()} StockPilot AI. All rights reserved.</p>
            <div className="font-mono text-xs text-slate-500 text-center sm:text-right">
              Built for Precision Cold-Chain &amp; Food Operations · Global
            </div>
          </div>
        </div>
      </footer>

      {/* SCROLL SPY RAIL - section names beside the scrollbar while scrolling */}
      {showBackToTop ? (
        <nav
          className="scroll-rail"
          data-visible={railVisible ? "true" : undefined}
          aria-label="Page sections"
          onPointerEnter={keepRailVisible}
          onPointerLeave={hideRailSoon}
          onFocus={keepRailVisible}
          onBlur={hideRailSoon}
        >
          {LANDING_SECTIONS.map((section) => {
            const active = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => jumpToSection(section.id)}
                aria-current={active ? "true" : undefined}
                data-active={active ? "true" : undefined}
                className="scroll-rail-link"
              >
                <span className="scroll-rail-label">{section.label}</span>
                <span className="scroll-rail-tick" aria-hidden="true" />
              </button>
            );
          })}
        </nav>
      ) : null}

      {/* FLOATING BACK TO HOME */}
      {showBackToTop ? (
        <div className="back-to-top-stage">
          <button type="button" onClick={backToHome} className="back-to-top" aria-label="Back to home" title="Back to home">
            <ArrowUp className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
