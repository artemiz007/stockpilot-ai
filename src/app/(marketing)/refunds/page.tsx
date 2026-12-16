import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Refund policy",
  description: "StockPilot AI refund and cancellation policy: a 14-day free trial, cancel any time, and no refund for a period already used.",
  path: "/refunds",
  image: "/og/refunds.png",
});

const SECTIONS = [
  {
    title: "1. Free trial",
    body: "Every plan starts with a 14-day free trial and no card is required. If you do not activate a paid plan before the trial ends, nothing is charged and your workspace simply becomes read-only.",
  },
  {
    title: "2. Cancelling a paid plan",
    body: "You can cancel at any time from Billing, or by writing to us. Cancellation stops the next renewal and you keep full access until the end of the period you have already paid for. We do not refund a period you have already used.",
  },
  {
    title: "3. Monthly plans",
    body: "Monthly subscriptions are not refunded for partial months. If you cancel part-way through a month, access continues until the end of that month and no further charge is made.",
  },
  {
    title: "4. Annual plans",
    body: "If you cancel an annual plan within 14 days of being charged, tell us and we refund the unused full months of the year you paid for. Months already elapsed are not refunded. After those 14 days, an annual plan runs to the end of its paid term without a refund.",
  },
  {
    title: "5. Charges made in error",
    body: "If you were charged twice, charged after cancelling, or charged an amount you did not agree to, contact us within 30 days of the charge with the invoice number. We refund the incorrect amount in full.",
  },
  {
    title: "6. Service failure",
    body: "If a paid feature is unavailable for a sustained period because of a fault on our side, contact us within 30 days. We will refund the affected portion of your subscription or extend it by the equivalent time, at your choice.",
  },
  {
    title: "7. How to request a refund",
    body: "Email billing@stockpilotai.trade or use the contact form, quoting your business name and invoice number. We reply within one business day and process approved refunds within 10 business days, to the original payment method (the same bank account for bank transfers). Refunds include any VAT that was charged on the refunded amount, and we issue a credit note for it.",
  },
  {
    title: "8. Chargebacks",
    body: "Please contact us before asking your bank or card issuer to reverse a payment — most issues are resolved the same day, and a chargeback freezes the account while it is investigated.",
  },
  {
    title: "9. Your statutory rights",
    body: "Nothing in this policy limits rights you have under mandatory consumer-protection law in your country of residence.",
  },
  {
    title: "10. Changes to this policy",
    body: "We may update this policy; the version published here applies to charges made after it is posted. Material changes are announced in-app before they take effect.",
  },
];

export default function RefundsPage() {
  return (
    <section className="py-16">
      <div className="container-page max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight" data-reveal>Refund <span className="text-shimmer">policy</span></h1>
        <p className="mt-2 text-xs text-muted-foreground" data-reveal>Last updated: 6 December 2026</p>
        <p className="card-surface spotlight mt-6 rounded-lg p-4 text-sm leading-relaxed text-muted-foreground" data-reveal data-spotlight>
          Payments for StockPilot AI are processed by Paddle.com Market Ltd, which acts as our merchant of record. That
          means your order is placed with Paddle rather than with us, Paddle&apos;s name appears on your bank or card
          statement, Paddle collects and remits any sales tax or VAT, and refunds are returned by Paddle to your
          original payment method. You can also reach Paddle&apos;s buyer support at{" "}
          <a href="https://paddle.net" target="_blank" rel="noreferrer" className="underline">
            paddle.net
          </a>
          .
        </p>
        <div className="mt-8 space-y-4">
          {SECTIONS.map((section) => (
            <div key={section.title} className="card-surface spotlight p-5" data-reveal data-spotlight>
              <h2 className="text-sm font-semibold">{section.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-xs text-muted-foreground" data-reveal>
          Billing and cancellation details are also covered in our{" "}
          <Link href="/terms" className="underline">
            terms of service
          </Link>
          . Questions about a charge?{" "}
          <Link href="/contact" className="underline">
            Contact us
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
