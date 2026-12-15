"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BellRing,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileText,
  LifeBuoy,
  Mail,
  MessagesSquare,
  PackageSearch,
  Plug,
  Rocket,
  ScanBarcode,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CATEGORIES = [
  "Getting started",
  "Inventory",
  "Alerts & automation",
  "AI & reports",
  "Team & account",
  "Billing",
  "Troubleshooting",
] as const;

type Category = (typeof CATEGORIES)[number];

type Guide = {
  id: string;
  category: Category;
  icon: LucideIcon;
  title: string;
  path?: string;
  href?: string;
  summary: string;
  steps: string[];
  tip?: string;
};

type Faq = {
  id: string;
  category: Category;
  question: string;
  answer: string;
};

const GUIDES: Guide[] = [
  {
    id: "create-account",
    category: "Getting started",
    icon: Rocket,
    title: "Create your account and workspace",
    path: "/register",
    href: "/register",
    summary: "Start a 14-day trial, verify your email and finish the short setup wizard.",
    steps: [
      "Open Start free trial, enter your name, email and password, then create the account.",
      "Open the verification email and confirm your email address.",
      "In the setup wizard, enter your business name, type, country, timezone and currency.",
      "Set your expiry alert days, notification choices and starting plan. You can also add a sample catalogue to explore first.",
    ],
    tip: "Your timezone controls when daily reports and nightly alert scans run. Choose the timezone of your business, not your current location.",
  },
  {
    id: "dashboard-overview",
    category: "Getting started",
    icon: BarChart3,
    title: "Read the dashboard",
    path: "/dashboard",
    href: "/dashboard",
    summary: "See stock value, low stock, expiry risk, wastage, recent movements and reorder ideas in one place.",
    steps: [
      "Start on the Dashboard each morning. Check Low stock, Expiring in 7 days and Expired stock first.",
      "Open Expiring soon or Reorder recommendations to see the items that need a decision.",
      "Use Record movement for a quick receipt, sale or waste entry, or Add product to create a new item.",
      "Follow View all or Full ledger to open the full list behind a card.",
    ],
    tip: "Figures come from recorded stock movements. If a number looks wrong, check the ledger and record an adjustment instead of editing the product.",
  },
  {
    id: "workspace-settings",
    category: "Getting started",
    icon: Settings,
    title: "Set up business settings and alerts",
    path: "/settings",
    href: "/settings",
    summary: "Change your business details, alert schedule, notification choices and report settings.",
    steps: [
      "Open Settings from the sidebar.",
      "Update the business profile, timezone, currency and contact details, then save.",
      "Change the alert schedule in days before expiry. The default is 30, 14, 7, 3 and 0 days.",
      "Turn email or WhatsApp alerts on or off. WhatsApp needs a phone number and a plan that includes it.",
      "Use Notification test to send a test message and confirm delivery.",
    ],
    tip: "Timezone and alert schedule changes apply to the next scheduled run. The nightly scan runs on the server, so your browser can stay closed.",
  },
  {
    id: "add-product",
    category: "Inventory",
    icon: PackageSearch,
    title: "Add a product",
    path: "/inventory/new",
    href: "/inventory/new",
    summary: "Create one product with a unique SKU, prices, stock levels and optional expiry tracking.",
    steps: [
      "Open Inventory and choose Add product (owners only).",
      "Enter the product name, SKU and optional barcode, category, unit, purchase price and selling price.",
      "Set the minimum stock level. Set a maximum level if you want a clear reorder target.",
      "Choose a supplier and storage location, then turn on Track expiry dates for perishable items.",
      "Enter an opening quantity and, for expiry-tracked items, a batch number and expiry date, then choose Create product.",
    ],
    tip: "SKU must be unique inside your business. Opening stock is recorded as a stock movement, so it appears in the ledger with your name.",
  },
  {
    id: "import-products",
    category: "Inventory",
    icon: FileText,
    title: "Import products from CSV",
    path: "/inventory/import",
    href: "/inventory/import",
    summary: "Bring your product list and opening quantities from Excel or Google Sheets in one upload.",
    steps: [
      "Open Inventory and choose Import (owners only).",
      "Download the Template, or prepare a UTF-8 CSV file no larger than 2 MB. The name and sku columns are required.",
      "Fill optional columns for barcode, category, unit, prices, quantity, min_stock, max_stock, supplier, location, track_expiry, expiry_date and batch_number.",
      "Upload the file or paste the CSV content. Choose what happens when a SKU already exists.",
      "Choose Start import and review the row results. Fix any error rows and import them again.",
    ],
    tip: "Existing SKUs are updated. The quantity column is added as received stock, so it never silently overwrites a stock balance.",
  },
  {
    id: "inventory-search",
    category: "Inventory",
    icon: Search,
    title: "Find, filter and export inventory",
    path: "/inventory",
    href: "/inventory",
    summary: "Search your catalogue and filter it by category, status or low stock.",
    steps: [
      "Open Inventory from the sidebar.",
      "Search by product name, SKU or barcode.",
      "Filter by category, status (Active, Archived or All) or tick Low stock only, then choose Filter.",
      "Choose Export CSV to download your current product list.",
      "Select a product name to open its details, batches and history.",
    ],
    tip: "Choose Reset to clear the filters and see the full catalogue again.",
  },
  {
    id: "product-details",
    category: "Inventory",
    icon: PackageSearch,
    title: "Open a product, batches and history",
    path: "/inventory/[id]",
    summary: "Review one item, its batches, stock balance and every movement that changed it.",
    steps: [
      "Open Inventory and select the product name.",
      "Review the current balance, prices, minimum and maximum levels, supplier and storage location.",
      "Open the batch list to see each batch quantity, expiry date and age.",
      "Review the movement history to see who changed the stock, when and why.",
      "Choose Edit to change product details. Use a stock movement to correct quantity.",
    ],
    tip: "Products with expiry tracking keep separate batches. Other products keep one running balance.",
  },
  {
    id: "record-movement",
    category: "Inventory",
    icon: ScanBarcode,
    title: "Record a stock movement",
    path: "/movements",
    href: "/movements",
    summary: "Record a receipt, sale, issue, waste, return or stock adjustment. Every entry is permanent.",
    steps: [
      "Open Stock movements and use Record a movement, or open a product and choose Record movement.",
      "Choose the movement type: received, issued, sold, damaged, expired, adjustment or returned.",
      "Choose the product and quantity. For an adjustment, use a minus sign to reduce stock.",
      "For expiry-tracked items, choose a batch or leave it empty to use FIFO by earliest expiry. For a receipt, enter a batch number and expiry date.",
      "Add an optional unit cost, reference and notes, then choose Record movement.",
    ],
    tip: "The ledger is immutable: you cannot edit or delete an old row. If you make a mistake, record an adjustment with a clear reference and note.",
  },
  {
    id: "archive-product",
    category: "Inventory",
    icon: ShieldCheck,
    title: "Archive a product without losing history",
    path: "/inventory/[id]",
    summary: "Stop using an item while keeping its batches, movements and reports intact.",
    steps: [
      "Open the product from Inventory.",
      "Choose Edit or the archive action on the product page.",
      "Set the status to Archived and save.",
      "Find it later under Inventory with the status filter set to Archived.",
    ],
    tip: "Archived products keep their history and stop counting toward low-stock and expiry alerts. You can restore them later.",
  },
  {
    id: "expiry-dates",
    category: "Alerts & automation",
    icon: CalendarClock,
    title: "Track expiry dates and resolve alerts",
    path: "/expiry",
    href: "/expiry",
    summary: "See expired, 3-day, 7-day and 30-day risk buckets and handle open expiry alerts.",
    steps: [
      "Turn on Track expiry dates on each perishable product, and record a batch number and expiry date when you receive stock.",
      "Open Expiry dates to see the value at risk and the open alerts list.",
      "Use Alert schedule to change the day thresholds in Settings.",
      "Remove or write off unusable stock with a damaged or expired movement, then choose Resolve on the alert.",
    ],
    tip: "Alerts are raised once per batch per threshold, so the same batch does not send the same alert twice. The server scan runs without a browser open.",
  },
  {
    id: "low-stock",
    category: "Alerts & automation",
    icon: BellRing,
    title: "Use low-stock alerts and reorder suggestions",
    path: "/low-stock",
    href: "/low-stock",
    summary: "Find items at or below the minimum level and see a suggested quantity to buy.",
    steps: [
      "Set a minimum stock level on each product. Set a maximum level if you want a fixed reorder target.",
      "Open Low stock from the sidebar. Items at or below the minimum appear with suggested quantities.",
      "Read the Basis column: History uses your 30-day usage; Threshold uses only the minimum level.",
      "Review days of cover and estimated cost before you order. Nothing is ordered or paid automatically.",
    ],
    tip: "Suggested quantity = target level minus stock on hand minus stock already on pending purchase orders. Low-stock alerts appear once per product until stock rises above the minimum.",
  },
  {
    id: "purchase-orders",
    category: "Alerts & automation",
    icon: ShoppingCart,
    title: "Draft, approve and receive a purchase order",
    path: "/purchase-orders",
    href: "/purchase-orders",
    summary: "Turn reorder suggestions into a draft order, approve it as an owner, then receive the stock.",
    steps: [
      "Open Low stock and use Draft a purchase order. Adjust quantities, add a supplier and notes, then choose Create draft order.",
      "Open Purchase orders. An owner chooses Approve on a pending order.",
      "When the delivery arrives, choose Mark received. Each line records a received stock movement with the order reference.",
      "Choose Cancel to stop an order that is still draft, pending or approved, before it is received.",
    ],
    tip: "Creating an order does not contact the supplier or take payment. Stock changes only when an order is marked received, or when you record a receipt yourself.",
  },
  {
    id: "automations",
    category: "Alerts & automation",
    icon: Zap,
    title: "Run automations and review their suggestions",
    path: "/automations",
    href: "/automations",
    summary: "Switch on rules that draft restock orders, flag expiring batches, find dead stock and suggest reorder points.",
    steps: [
      "Open Automations and switch on the rules you want.",
      "Choose Run to check your stock now. The run history shows what each rule did and when.",
      "Open What needs a decision to review draft orders, clearance ideas and dead stock suggestions.",
      "Choose Done or Dismiss when you finish a suggestion. You still approve every order and every cost.",
    ],
    tip: "Automations suggest and draft; they never place an order or spend money without a human decision.",
  },
  {
    id: "integrations",
    category: "Alerts & automation",
    icon: Plug,
    title: "Check integrations and message delivery",
    path: "/integrations",
    href: "/integrations",
    summary: "See the connection status for email, WhatsApp, the AI assistant and payments.",
    steps: [
      "Open Integrations from the sidebar.",
      "Review the connection status cards and recent scheduled runs.",
      "Open Notification delivery log to check whether an email or WhatsApp message was sent, skipped or failed.",
      "Use Settings to change alert choices and send a test notification.",
    ],
    tip: "Email and WhatsApp delivery depend on your plan and your saved notification settings. If delivery fails, check the log first.",
  },
  {
    id: "ai-assistant",
    category: "AI & reports",
    icon: Sparkles,
    title: "Ask the AI inventory assistant",
    path: "/assistant",
    href: "/assistant",
    summary: "Ask questions in plain language and get answers from your own records through read-only tools.",
    steps: [
      "Open AI assistant from the sidebar. It is available on the Business and Professional plans.",
      "Ask a clear question, such as which products expire this week or what stock is low.",
      "Read the answer and the records it uses. The assistant cannot change stock or create orders.",
      "If the assistant is not included in your plan, open Billing to upgrade. Your data stays in place.",
    ],
    tip: "The assistant can only query your own business with read-only tools. It does not see another business's data and does not guess figures.",
  },
  {
    id: "analytics",
    category: "AI & reports",
    icon: BarChart3,
    title: "Read analytics and wastage trends",
    path: "/analytics",
    href: "/analytics",
    summary: "Use deeper charts for inbound and outbound stock, wastage, category value and products that need attention.",
    steps: [
      "Open Analytics. This page is available on the Professional plan.",
      "Choose a range such as 3, 6 or 12 months.",
      "Read inbound, outbound and wastage charts, category valuation, wastage trend and highest wastage.",
      "Open Products needing attention or Low stock to act on what you find.",
    ],
    tip: "Analytics figures come from recorded stock transactions. Wastage only appears after you record damaged or expired movements.",
  },
  {
    id: "reports",
    category: "AI & reports",
    icon: FileText,
    title: "Generate, open and send reports",
    path: "/reports",
    href: "/reports",
    summary: "Create a report now or let the schedule send one at 08:00 in your timezone.",
    steps: [
      "Open Reports from the sidebar.",
      "Use Generate now and choose a report type. Use the email option to generate and send it.",
      "Open Generated reports to view a report or download its file.",
      "Open Report settings to change the schedule and delivery choices in Settings.",
    ],
    tip: "Scheduled reports use your business timezone. Daily reports are scheduled for 08:00 by default.",
  },
  {
    id: "team",
    category: "Team & account",
    icon: Users,
    title: "Invite staff and manage roles",
    path: "/team",
    href: "/team",
    summary: "Owners invite team members by email, set roles and remove access.",
    steps: [
      "Open Team (owners only). The plan sets the number of staff accounts you can add.",
      "Enter the staff email and choose the role in Invite a team member.",
      "Share the invitation link. Invitations expire after 7 days; use Revoke to cancel an unused one.",
      "Use Members to change a role or remove a member who no longer needs access.",
    ],
    tip: "Owners can see billing and team settings. Staff can work with stock but cannot open billing or change another business's data.",
  },
  {
    id: "team-chat",
    category: "Team & account",
    icon: MessagesSquare,
    title: "Use team chat",
    path: "/chat",
    href: "/chat",
    summary: "Share notes with everyone in your business in one room.",
    steps: [
      "Open Team chat from the sidebar when it is enabled for your business.",
      "Type a message and send it. Owners and staff in your business see the same room.",
      "Use chat for short updates such as a delivery note or a stock count reminder.",
      "If chat is not in your plan, open Billing to compare plans.",
    ],
    tip: "Team chat is text only. It has no direct messages and no file uploads.",
  },
  {
    id: "profile",
    category: "Team & account",
    icon: ShieldCheck,
    title: "Change your profile, password and theme",
    path: "/account",
    href: "/account",
    summary: "Manage your name, email verification, password, appearance and business switch.",
    steps: [
      "Select your name at the bottom of the sidebar to open Profile.",
      "Update your full name, resend the verification email, or set a new password.",
      "Changing your password signs you out on every device. Sign in again with the new password.",
      "Use the palette button and the sun or moon button in the top bar to change accent colour and light or dark mode.",
      "Use the business switcher above the sidebar menu to move between businesses you belong to.",
    ],
    tip: "Business-wide settings such as timezone, currency and alert schedule live under Settings, not Profile.",
  },
  {
    id: "billing",
    category: "Billing",
    icon: CreditCard,
    title: "Manage your plan, payment and invoices",
    path: "/billing",
    href: "/billing",
    summary: "Owners can change plan, open the payment portal, download invoices and cancel or resume renewal.",
    steps: [
      "Open Billing (owners only) to see your current subscription and plan limits.",
      "Choose a plan to upgrade or downgrade. Open the payment portal to manage the payment method.",
      "Open Invoices to download a receipt for a successful payment or activation.",
      "Choose Cancel to stop renewal at the end of the paid period. Choose Resume before then to keep the plan.",
      "When a trial ends or a subscription is inactive, the account becomes read-only until you choose a plan.",
    ],
    tip: "Your data stays in place when you upgrade, downgrade or become read-only. You can still export your inventory.",
  },
  {
    id: "support",
    category: "Team & account",
    icon: LifeBuoy,
    title: "Get help from support",
    path: "/support",
    href: "/support",
    summary: "Use the support assistant, open a ticket and read the knowledge base inside the console.",
    steps: [
      "Open Support from the sidebar.",
      "Ask the support assistant first. It answers from the knowledge base and escalates billing, security and unresolved technical issues.",
      "If you still need help, open a ticket with a clear subject, category and description.",
      "Open Your tickets to read replies or add more details.",
      "You can also use the public Contact page or read the FAQ.",
    ],
    tip: "A specialist answers tickets within one business day.",
  },
  {
    id: "cannot-sign-in",
    category: "Troubleshooting",
    icon: AlertTriangle,
    title: "I cannot sign in",
    summary: "Fix the common sign-in problems before you contact support.",
    steps: [
      "Check that you use the same email address that received the invitation or verification email.",
      "Use Forgot password on the Sign in page to set a new password.",
      "If your account is new, verify your email address from the link in your inbox.",
      "If an invitation expired, ask the owner to send a new invitation from Team.",
      "Still blocked? Open a ticket or contact us with your account email and the exact error message.",
    ],
  },
  {
    id: "read-only",
    category: "Troubleshooting",
    icon: AlertTriangle,
    title: "My account is read-only",
    summary: "See why stock changes are blocked and how to restore full access.",
    steps: [
      "The account becomes read-only when a trial ends or a subscription is inactive.",
      "An owner opens Billing, chooses a plan and completes payment, or resumes the subscription.",
      "Staff cannot change billing. Ask your owner to check Billing.",
      "After the plan is active again, reload the page. Your data and history remain in place.",
    ],
    tip: "While read-only, you can still view data and export your inventory.",
  },
  {
    id: "alerts-missing",
    category: "Troubleshooting",
    icon: AlertTriangle,
    title: "I do not get expiry or low-stock alerts",
    summary: "Check the product setup, alert schedule, notification settings and delivery log.",
    steps: [
      "For expiry alerts, turn on Track expiry dates on the product and make sure its batches have expiry dates and open stock.",
      "For low-stock alerts, set a minimum stock level and make sure stock is at or below that level.",
      "Open Settings and check the alert schedule, business timezone and notification choices.",
      "Use Notification test in Settings, then check the delivery log under Integrations.",
      "Remember that the nightly scan runs on the server and raises one alert per batch per threshold.",
    ],
  },
  {
    id: "import-fails",
    category: "Troubleshooting",
    icon: AlertTriangle,
    title: "My CSV import fails or shows errors",
    summary: "Fix the usual file and column problems before you upload again.",
    steps: [
      "Save the file as UTF-8 CSV, not an Excel workbook. Keep it under 2 MB.",
      "Make sure the header row includes name and sku. Every row needs both values.",
      "Use YYYY-MM-DD for expiry_date, and numbers only for prices with no currency symbol.",
      "Check that each SKU is unique inside a row set, or choose the correct option for existing SKUs.",
      "Fix the rows shown in the error report, then import the file again.",
    ],
    tip: "Use the Template button on the import page to get the exact column headings.",
  },
  {
    id: "wrong-stock",
    category: "Troubleshooting",
    icon: AlertTriangle,
    title: "The stock quantity looks wrong",
    summary: "Find the cause and correct it safely with a new movement.",
    steps: [
      "Open the product and check its movement history for a missing receipt, sale, waste entry or duplicate entry.",
      "Open Stock movements and filter by that product to see the full ledger.",
      "Record an Adjustment movement to correct the balance. Use a minus sign to reduce stock and add a reference and note.",
      "If the item has batches, choose the batch you counted. Leave the batch empty to use FIFO by earliest expiry.",
      "Never try to edit an old movement. The ledger keeps every entry for audit.",
    ],
  },
  {
    id: "ai-unavailable",
    category: "Troubleshooting",
    icon: AlertTriangle,
    title: "The AI assistant is unavailable",
    summary: "Check your plan, connection status and the way you ask the question.",
    steps: [
      "The AI assistant is included on Business and Professional plans. Starter does not include it.",
      "Open Integrations to check that the AI assistant connection is active.",
      "Ask one clear question at a time, with a product name or date range if possible.",
      "AI requests are rate limited per hour. Wait a short time if you reach the limit.",
      "If the page keeps failing, open a support ticket with the question and the time of the error.",
    ],
  },
  {
    id: "plan-change",
    category: "Troubleshooting",
    icon: AlertTriangle,
    title: "A plan change or upgrade did not appear",
    summary: "Confirm the payment, refresh the page and check plan limits.",
    steps: [
      "Reload Billing and check that the new plan name and status appear.",
      "Open Invoices to confirm a payment or plan activation was recorded.",
      "A new plan limit applies to new products and new staff invitations. Existing data stays in place.",
      "If payment left your bank but the plan is still old, open a ticket and include the invoice or payment reference.",
    ],
  },
];

const FAQS: Faq[] = [
  {
    id: "how-stock-calculated",
    category: "Inventory",
    question: "How does the app calculate stock?",
    answer:
      "Every change is recorded as a stock movement. For products with expiry tracking, stock is the sum of open batches. For other products, stock is the running balance. You never type over the balance directly; you record a movement.",
  },
  {
    id: "delete-product",
    category: "Inventory",
    question: "Can I delete a product?",
    answer:
      "Use Archived status instead of deleting. An archived product keeps its batches, movements and report history. It stops counting toward low-stock and expiry alerts, and you can restore it at any time.",
  },
  {
    id: "expiry-work",
    category: "Alerts & automation",
    question: "How do expiry alerts work?",
    answer:
      "Turn on Track expiry dates on a product, then record batches with expiry dates. The server scan checks each batch against your alert schedule (30, 14, 7, 3 and 0 days by default). It raises one alert per batch per threshold and checks again each night.",
  },
  {
    id: "auto-order",
    category: "Alerts & automation",
    question: "Does the app order stock automatically?",
    answer:
      "No. Reorder suggestions and automations only draft or suggest. An owner must approve a purchase order, and stock changes only when you mark the order received or record a receipt movement.",
  },
  {
    id: "trial-end",
    category: "Billing",
    question: "What happens when my trial ends?",
    answer:
      "The account moves to read-only until an owner chooses a plan and completes payment. Your data stays in place, and you can still view records and export your inventory.",
  },
  {
    id: "cancel-plan",
    category: "Billing",
    question: "How do I cancel my subscription?",
    answer:
      "An owner opens Billing and chooses Cancel. Access continues until the end of the paid period. After that, the account moves to read-only until a plan is activated again.",
  },
  {
    id: "plan-features",
    category: "Billing",
    question: "Which plan includes AI, WhatsApp and analytics?",
    answer:
      "Business includes the AI assistant and WhatsApp alerts. Professional adds advanced analytics, team chat, priority support and higher product and staff limits. Check the plan table above or the Pricing page for current limits.",
  },
  {
    id: "data-private",
    category: "Team & account",
    question: "Is my inventory data private?",
    answer:
      "Yes. Every request is scoped to your business on the server. The AI assistant uses read-only tools that only query your own business, and staff only see businesses they belong to.",
  },
  {
    id: "multiple-users",
    category: "Team & account",
    question: "Can other people use the same business account?",
    answer:
      "Yes. An owner invites staff from Team. Each person gets their own sign-in and is recorded on every stock movement they make. The plan sets how many staff accounts you can add.",
  },
  {
    id: "export-data",
    category: "Inventory",
    question: "How do I export my data?",
    answer:
      "Open Inventory and choose Export CSV to download your product list. Open Reports to generate and open stock reports. Your data stays available if you change plan or become read-only.",
  },
  {
    id: "change-currency",
    category: "Getting started",
    question: "How do I change currency or timezone?",
    answer:
      "Open Settings as an owner. Update the currency or timezone and save. The timezone controls when scheduled scans and reports run; currency changes how amounts are displayed.",
  },
  {
    id: "support-response",
    category: "Team & account",
    question: "How fast does support reply?",
    answer:
      "A specialist answers a support ticket within one business day. The support assistant replies immediately and can escalate billing, security and unresolved technical issues to a person.",
  },
];

const QUICK_START = [
  {
    title: "1. Open your workspace",
    body: "Create an account, verify your email and finish the setup wizard. Set your timezone, currency and alert schedule.",
    href: "/register",
    linkLabel: "Start free trial",
  },
  {
    title: "2. Add products",
    body: "Add products one at a time from Inventory, or import a CSV from Excel or Google Sheets. Set minimum stock on every item you want to track.",
    href: "/inventory/new",
    linkLabel: "Open Add product",
  },
  {
    title: "3. Record opening stock",
    body: "Add an opening quantity when you create the product, or record a Received movement with a batch number and expiry date for perishable stock.",
    href: "/movements",
    linkLabel: "Open Stock movements",
  },
  {
    title: "4. Work the daily list",
    body: "Check the Dashboard each morning, act on Expiry dates and Low stock, and approve any purchase orders that need a decision.",
    href: "/dashboard",
    linkLabel: "Open Dashboard",
  },
];

const DAILY_ROUTINE = [
  {
    title: "Every morning",
    points: [
      "Open Dashboard and read Low stock, Expiring in 7 days and Expired stock.",
      "Open Expiry dates and Low stock to see what needs action today.",
      "Approve or receive purchase orders that are waiting.",
    ],
  },
  {
    title: "When stock arrives",
    points: [
      "Record a Received movement with quantity, batch number, expiry date, unit cost and a reference.",
      "Or open Purchase orders and choose Mark received when an approved order arrives.",
      "Check that the new batch is in the product's batch list.",
    ],
  },
  {
    title: "When you sell or use stock",
    points: [
      "Record a Sold or Issued movement for the product and quantity.",
      "Leave the batch empty to take stock from the earliest expiry batch first (FIFO).",
      "Add a reference such as an order number or invoice number.",
    ],
  },
  {
    title: "When stock is damaged or expired",
    points: [
      "Record a Damaged or Expired movement for the correct batch.",
      "Choose Resolve on the matching expiry alert once the stock is handled.",
      "Review Analytics or Reports to see wastage over time.",
    ],
  },
  {
    title: "When you count stock",
    points: [
      "Compare the counted quantity with the stock balance.",
      "Record an Adjustment for the difference: positive to add, minus to reduce.",
      "Write a clear note so the next person understands the change.",
    ],
  },
  {
    title: "Every week or month",
    points: [
      "Open Reports and generate or download the stock report.",
      "Open Automations and review suggestions for restock, clearance or dead stock.",
      "Open Analytics (Professional) to review trends and category value.",
    ],
  },
];

const PLAN_ROWS = [
  { label: "Monthly price", starter: "$15", business: "$29", professional: "$59" },
  { label: "Annual price", starter: "$150", business: "$290", professional: "$590" },
  { label: "Products", starter: "100", business: "1,000", professional: "10,000" },
  { label: "Staff accounts", starter: "1", business: "5", professional: "25" },
  { label: "Expiry and low-stock alerts", starter: "Yes", business: "Yes", professional: "Yes" },
  { label: "AI assistant", starter: "No", business: "Yes", professional: "Yes" },
  { label: "WhatsApp alerts", starter: "No", business: "Yes", professional: "Yes" },
  { label: "Advanced analytics", starter: "No", business: "No", professional: "Yes" },
  { label: "Automated reports", starter: "Monthly", business: "Yes", professional: "Yes" },
  { label: "Team chat", starter: "No", business: "No", professional: "Yes" },
  { label: "Priority support", starter: "No", business: "No", professional: "Yes" },
];

function GuideCard({ guide }: { guide: Guide }) {
  const Icon = guide.icon;
  return (
    <article id={`guide-${guide.id}`} className="card-surface spotlight hover-group flex flex-col p-5 scroll-mt-24" data-reveal data-spotlight>
      <div className="flex items-start justify-between gap-3">
        <div className="icon-tile flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
        {guide.path ? (
          <code className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
            {guide.path}
          </code>
        ) : null}
      </div>
      <p className="mt-3 text-[10px] font-semibold uppercase tracking-wide text-primary">{guide.category}</p>
      <h3 className="mt-1 text-base font-semibold">{guide.title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{guide.summary}</p>
      <ol className="mt-4 space-y-2">
        {guide.steps.map((step, index) => (
          <li key={step} className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-foreground">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      {guide.tip ? (
        <div className="mt-4 flex gap-2 rounded-lg border border-border bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <p>{guide.tip}</p>
        </div>
      ) : null}
      {guide.href ? (
        <div className="mt-4 pt-1">
          <Link href={guide.href} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Open this screen <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </article>
  );
}

function FaqItem({ faq, open = false }: { faq: Faq; open?: boolean }) {
  return (
    <details id={`faq-${faq.id}`} className="group p-4 scroll-mt-24" open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium">
        {faq.question}
        <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden="true">
          +
        </span>
      </summary>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
    </details>
  );
}

export function HelpCenter() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | Category>("All");

  const normalizedQuery = query.trim().toLowerCase();
  const filtering = normalizedQuery.length > 0 || category !== "All";

  const filteredGuides = useMemo(
    () =>
      GUIDES.filter((guide) => {
        if (category !== "All" && guide.category !== category) return false;
        if (!normalizedQuery) return true;
        return [guide.title, guide.summary, guide.category, guide.path ?? "", guide.tip ?? "", ...guide.steps]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      }),
    [category, normalizedQuery],
  );

  const filteredFaqs = useMemo(
    () =>
      FAQS.filter((faq) => {
        if (category !== "All" && faq.category !== category) return false;
        if (!normalizedQuery) return true;
        return `${faq.question} ${faq.answer} ${faq.category}`.toLowerCase().includes(normalizedQuery);
      }),
    [category, normalizedQuery],
  );

  const groupedGuides = CATEGORIES.map((group) => ({
    category: group,
    guides: GUIDES.filter((guide) => guide.category === group),
  })).filter((group) => group.guides.length > 0);

  const resultCount = filteredGuides.length + filteredFaqs.length;
  const matchingFaqs = filtering ? filteredFaqs : FAQS;

  return (
    <>
      <div className="card-surface spotlight rounded-2xl p-4 md:p-5" data-reveal data-spotlight>
        <label htmlFor="help-search" className="sr-only">
          Search help topics
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="help-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search help: expiry alerts, CSV import, billing, AI assistant..."
            className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-4 text-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/50"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter help by topic">
          <button
            type="button"
            onClick={() => setCategory("All")}
            aria-pressed={category === "All"}
            className={
              category === "All"
                ? "rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                : "rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
            }
          >
            All topics
          </button>
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={
                category === item
                  ? "rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                  : "rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {filtering
              ? `${resultCount} result${resultCount === 1 ? "" : "s"} for ${category === "All" ? "all topics" : category}${normalizedQuery ? ` matching "${query.trim()}"` : ""}.`
              : `${GUIDES.length} guides and ${FAQS.length} answers. Search or pick a topic to narrow them down.`}
          </p>
          {filtering ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("All");
              }}
              className="text-xs font-medium text-primary hover:underline"
            >
              Clear search and filters
            </button>
          ) : null}
        </div>
      </div>

      {filtering ? (
        <section className="mt-8" aria-label="Search results">
          {resultCount === 0 ? (
            <Card>
              <CardContent className="py-10 text-center">
                <BookOpen className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold">No help topic matches that search</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                  Try a shorter word, clear the topic filter, or contact support with your question.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setCategory("All");
                    }}
                  >
                    Clear search
                  </Button>
                  <Button asChild size="sm">
                    <Link href="/contact">Contact support</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {filteredGuides.length > 0 ? (
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">
                    Guides <span className="text-sm font-normal text-muted-foreground">({filteredGuides.length})</span>
                  </h2>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {filteredGuides.map((guide) => (
                      <GuideCard key={guide.id} guide={guide} />
                    ))}
                  </div>
                </div>
              ) : null}

              {matchingFaqs.length > 0 ? (
                <div className="mt-8">
                  <h2 className="text-lg font-semibold tracking-tight">
                    Answers <span className="text-sm font-normal text-muted-foreground">({matchingFaqs.length})</span>
                  </h2>
                  <div className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">
                    {matchingFaqs.map((faq) => (
                      <div key={faq.id} id={`faq-${faq.id}`} className="p-4 scroll-mt-24">
                        <p className="text-sm font-medium">{faq.question}</p>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : (
        <>
          <nav className="mt-6 flex flex-wrap gap-2 text-xs" aria-label="On this page">
            {[
              ["#quick-start", "Quick start"],
              ["#console-guide", "Console guide"],
              ["#daily-routine", "Daily routine"],
              ["#plans", "Plans and limits"],
              ["#faq", "FAQ"],
              ["#contact-support", "Contact support"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-full border border-border bg-card px-3 py-1.5 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                {label}
              </a>
            ))}
          </nav>

          <section id="quick-start" className="mt-10 scroll-mt-24">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-xl font-semibold tracking-tight">Quick start</h2>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Follow these four steps from a new account to a working daily routine.
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {QUICK_START.map((step) => (
                <div key={step.title} className="card-surface p-5">
                  <h3 className="text-sm font-semibold">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                  <Link
                    href={step.href}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    {step.linkLabel} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </section>

          <section id="console-guide" className="mt-12 scroll-mt-24">
            <div className="flex items-center gap-2">
              <PackageSearch className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-xl font-semibold tracking-tight">Console guide</h2>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Every screen in the sidebar, with the exact steps to use it. Links open the real console; sign in first if needed.
            </p>

            <div className="mt-8 space-y-10">
              {groupedGuides.map((group) => (
                <div key={group.category}>
                  <div className="flex items-center gap-3">
                    <h3 className="text-base font-semibold">{group.category}</h3>
                    <span className="h-px flex-1 bg-border" />
                    <span className="text-xs text-muted-foreground">{group.guides.length} guides</span>
                  </div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {group.guides.map((guide) => (
                      <GuideCard key={guide.id} guide={guide} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section id="daily-routine" className="mt-12 scroll-mt-24">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-xl font-semibold tracking-tight">Daily routine</h2>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Use this rhythm to keep stock, alerts and reports accurate.
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {DAILY_ROUTINE.map((block) => (
                <div key={block.title} className="card-surface p-5">
                  <h3 className="text-sm font-semibold">{block.title}</h3>
                  <ul className="mt-3 space-y-2">
                    {block.points.map((point) => (
                      <li key={point} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section id="plans" className="mt-12 scroll-mt-24">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-xl font-semibold tracking-tight">Plans and limits</h2>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              All plans start with a 14-day trial. Prices are in USD. Limits are enforced on the server when you add products or invite staff.
            </p>
            <div className="mt-5 overflow-x-auto card-surface spotlight rounded-xl">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Feature</th>
                    <th className="px-4 py-3 font-medium">Starter</th>
                    <th className="px-4 py-3 font-medium">Business</th>
                    <th className="px-4 py-3 font-medium">Professional</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {PLAN_ROWS.map((row) => (
                    <tr key={row.label}>
                      <td className="px-4 py-2.5 font-medium">{row.label}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{row.starter}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{row.business}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{row.professional}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Prices and limits can change. Check the Pricing page or Billing for the current values. Upgrading or downgrading keeps all your data.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/pricing">Compare full plans</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/billing">Open Billing</Link>
              </Button>
            </div>
          </section>

          <section id="faq" className="mt-12 scroll-mt-24">
            <div className="flex items-center gap-2">
              <LifeBuoy className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-xl font-semibold tracking-tight">Frequently asked questions</h2>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Short answers to common questions about stock, alerts, plans, privacy and daily use.
            </p>
            <div className="mt-5 divide-y divide-border card-surface spotlight rounded-xl">
              {FAQS.map((faq) => (
                <FaqItem key={faq.id} faq={faq} />
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              The public FAQ page has more answers from the same knowledge base used by the support assistant.
              <Link href="/faq" className="ml-1 text-primary hover:underline">
                Read the FAQ
              </Link>
            </p>
          </section>

          <section id="contact-support" className="mt-12 scroll-mt-24">
            <div className="card-surface spotlight rounded-2xl p-6 md:p-8" data-reveal data-spotlight>
              <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                <div className="max-w-xl">
                  <Badge tone="default" className="mb-3">
                    <Mail className="h-3 w-3" aria-hidden="true" /> Still need help?
                  </Badge>
                  <h2 className="text-xl font-semibold tracking-tight">Talk to support</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Sign in and open Support to ask the assistant or create a ticket. A specialist answers tickets within one business day. For billing, account or data questions, include your workspace name and the email you sign in with.
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    Email:{" "}
                    <a href="mailto:support@stockpilotai.trade" className="font-medium text-primary hover:underline">
                      support@stockpilotai.trade
                    </a>
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button asChild>
                    <Link href="/support">Open Support</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/contact">Contact us</Link>
                  </Button>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
