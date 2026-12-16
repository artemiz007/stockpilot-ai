import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Terms of service",
  description: "The terms that apply when you create a StockPilot AI account and use the service.",
  path: "/terms",
  image: "/og/terms.png",
});

const SECTIONS = [
  {
    title: "1. Agreement",
    body: "By creating a StockPilot AI account you agree to these terms on behalf of the business you register. If you do not have authority to bind that business, do not create an account.",
  },
  {
    title: "2. The service",
    body: "StockPilot AI provides inventory, batch and expiry tracking, alerts, analytics, reporting, an AI assistant and team access. Features vary by subscription plan and are enforced server-side. We may improve or change features, but will not materially reduce a paid plan's core function during a paid period without notice.",
  },
  {
    title: "3. Subscriptions and billing",
    body: "Plans are billed monthly or annually in advance, in USD, the currency shown at checkout. Payments are processed by Paddle.com Market Ltd, which acts as our merchant of record: the sale is made with Paddle, Paddle's name appears on your statement, and Paddle collects and remits sales tax and VAT. Trials last 14 days unless stated otherwise. Subscriptions renew automatically until cancelled; cancellation stops the next renewal and access continues to the end of the paid period. Taxes such as VAT are added where applicable. Failed payments move the account to read-only until resolved.",
  },
  {
    title: "4. Your responsibilities",
    body: "You are responsible for the accuracy of the data you enter, for keeping credentials secure, for the actions of staff you invite, and for complying with food-safety, record-keeping and licensing rules that apply to your business. Alerts and reports are decision support, not a substitute for physical stock checks.",
  },
  {
    title: "5. Acceptable use",
    body: "Do not attempt to access another tenant's data, probe or bypass authorization, resell the service without agreement, or use the AI assistant to process unlawful content. We may suspend accounts that threaten platform integrity or other customers.",
  },
  {
    title: "6. AI outputs",
    body: "The AI assistant produces answers derived from your recorded data using read-only tools. Reorder suggestions are estimates, clearly labelled as such, and must be reviewed before purchasing. We do not automatically place orders or spend money on your behalf.",
  },
  {
    title: "7. Availability and support",
    body: "We aim for continuous availability but do not warrant uninterrupted service. Scheduled maintenance is announced in-app where practical. Support responds within one business day; Professional plans receive priority.",
  },
  {
    title: "8. Liability",
    body: "To the maximum extent permitted by law, our aggregate liability is limited to the fees you paid in the twelve months before the claim. We are not liable for indirect or consequential loss, including lost profit or spoiled stock, except where law requires otherwise.",
  },
  {
    title: "9. Termination and data",
    body: "You may cancel at any time. On termination we retain data for a short recovery window, after which it is deleted. Export your data before cancelling if you need a copy.",
  },
  {
    title: "10. Governing law",
    body: "These terms are governed by the laws of the jurisdiction where StockPilot AI is established, with disputes subject to the competent courts of that jurisdiction, without prejudice to mandatory consumer protections.",
  },
];

export default function TermsPage() {
  return (
    <section className="py-16">
      <div className="container-page max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight" data-reveal>Terms of <span className="text-shimmer">service</span></h1>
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
