import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy policy",
  description: "How StockPilot AI collects, uses and protects your account, business and inventory data.",
  path: "/privacy",
  image: "/og/privacy.png",
});

const SECTIONS = [
  {
    title: "1. Information we collect",
    body: "Account information (name, email, hashed password), business profile (name, category, location, timezone, currency, contact details), inventory records (products, batches, stock movements, suppliers), billing identifiers from our payment provider (customer and subscription IDs — never card numbers), support conversations, and technical logs (IP address, user agent, timestamps) used for security and debugging.",
  },
  {
    title: "2. How we use it",
    body: "To operate your account and tenant, compute inventory metrics and alerts, deliver scheduled reports, process subscriptions, answer support requests, prevent abuse, and improve the product. We do not sell personal data, and we do not use your inventory data to train third-party models.",
  },
  {
    title: "3. AI assistant",
    body: "When you use the AI assistant, your question and a compact set of query results for your own business are sent to our configured model provider. Responses are generated from those results only. Prompts and tool usage metadata are logged for auditing and rate limiting. The assistant is read-only and cannot modify your records.",
  },
  {
    title: "4. Sub-processors",
    body: "We use infrastructure and service providers for hosting, database, file storage, email delivery, WhatsApp messaging, AI inference and payment processing. Each receives only the data required for its function. A current list is available on request.",
  },
  {
    title: "5. Data retention",
    body: "Inventory records and audit logs are retained while your account is active. Deleting your account removes your business data; aggregated, non-identifying metrics may be retained. Transaction ledgers are immutable by design so history stays auditable for the life of the account.",
  },
  {
    title: "6. Security",
    body: "Passwords are stored with a slow, salted key-derivation function. Sessions use HTTP-only cookies with hashed tokens. Every request resolves your business scope server-side, and database row-level security is available for hosted deployments. Payment webhooks are signature-verified and processed idempotently.",
  },
  {
    title: "7. Your rights",
    body: "You can export your products and transactions from the app at any time, correct your profile details, or request deletion by contacting support. Where local law provides additional rights (including access, portability and objection), we honour them.",
  },
  {
    title: "8. Contact",
    body: "Privacy questions: privacy@stockpilotai.trade. For security reports please include steps to reproduce and avoid accessing data that is not yours.",
  },
];

export default function PrivacyPage() {
  return (
    <section className="py-16">
      <div className="container-page max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight" data-reveal>Privacy <span className="text-shimmer">policy</span></h1>
        <p className="mt-2 text-xs text-muted-foreground" data-reveal>Last updated: 27 November 2026</p>
        <div className="mt-8 space-y-4">
          {SECTIONS.map((section) => (
            <div key={section.title} className="card-surface spotlight p-5" data-reveal data-spotlight>
              <h2 className="text-sm font-semibold">{section.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
