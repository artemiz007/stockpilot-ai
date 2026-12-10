/**
 * Price build for a custom plan. Pure functions: no database, no payment.
 * The result is an estimate that a person confirms before anything is charged.
 */

export type QuoteFeature = { id: string; label: string; price: number; hint: string };

export const CUSTOM_BASE_PRICE = 19;
export const INCLUDED_PRODUCTS = 500;
export const EXTRA_PRODUCT_BLOCK = 1000;
export const EXTRA_PRODUCT_PRICE = 3.5;
export const INCLUDED_SEATS = 2;
export const EXTRA_SEAT_PRICE = 4;

export const CUSTOM_FEATURES: QuoteFeature[] = [
  { id: "ai", label: "AI inventory assistant", price: 9, hint: "Ask questions in plain language" },
  { id: "automations", label: "Automations", price: 9, hint: "Draft orders, expiry rescue, dead stock" },
  { id: "chat", label: "Team chat", price: 4, hint: "One shared room for your whole team" },
  { id: "whatsapp", label: "WhatsApp alerts", price: 6, hint: "Alerts on a phone number" },
  { id: "analytics", label: "Advanced analytics", price: 12, hint: "Usage trends and wastage charts" },
  { id: "priority", label: "Priority support", price: 15, hint: "One business day, named contact" },
];

export const TERMS = [
  { months: 1, label: "1 month", discount: 0 },
  { months: 12, label: "12 months", discount: 0.15 },
  { months: 24, label: "24 months", discount: 0.22 },
  { months: 36, label: "36 months", discount: 0.28 },
];

export type QuoteInput = { products: number; seats: number; months: number; features: string[] };

export type QuoteLine = { label: string; detail: string; amount: number };

export type QuoteBreakdown = {
  products: number;
  seats: number;
  months: number;
  features: string[];
  lines: QuoteLine[];
  monthly: number;
  discountPercent: number;
  discountAmount: number;
  total: number;
  perMonth: number;
};

export function clampInt(value: number, min: number, max: number, fallback: number): number {
  const number = Math.trunc(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function buildQuote(input: QuoteInput): QuoteBreakdown {
  const products = clampInt(input.products, 100, 200000, INCLUDED_PRODUCTS);
  const seats = clampInt(input.seats, 1, 200, INCLUDED_SEATS);
  const months = TERMS.find((term) => term.months === input.months)?.months ?? 1;
  const featureIds = CUSTOM_FEATURES.filter((feature) => input.features.includes(feature.id)).map((feature) => feature.id);

  const lines: QuoteLine[] = [
    { label: "Platform", detail: "Inventory, batches, expiry, low stock, reports", amount: CUSTOM_BASE_PRICE },
  ];

  const extraProducts = Math.max(0, products - INCLUDED_PRODUCTS);
  const productBlocks = Math.ceil(extraProducts / EXTRA_PRODUCT_BLOCK);
  const productCharge = productBlocks * EXTRA_PRODUCT_PRICE;
  if (productBlocks > 0) {
    lines.push({
      label: "Extra products",
      detail: `${extraProducts.toLocaleString()} above ${INCLUDED_PRODUCTS.toLocaleString()} — ${productBlocks} block(s) of ${EXTRA_PRODUCT_BLOCK.toLocaleString()}`,
      amount: productCharge,
    });
  }

  const extraSeats = Math.max(0, seats - INCLUDED_SEATS);
  const seatCharge = extraSeats * EXTRA_SEAT_PRICE;
  if (extraSeats > 0) {
    lines.push({ label: "Extra staff seats", detail: `${extraSeats} seat(s) above ${INCLUDED_SEATS}`, amount: seatCharge });
  }

  const featureCharge = CUSTOM_FEATURES.filter((feature) => featureIds.includes(feature.id)).reduce(
    (sum, feature) => sum + feature.price,
    0,
  );
  for (const feature of CUSTOM_FEATURES) {
    if (featureIds.includes(feature.id)) {
      lines.push({ label: feature.label, detail: feature.hint, amount: feature.price });
    }
  }

  const monthly = round2(CUSTOM_BASE_PRICE + productCharge + seatCharge + featureCharge);
  const term = TERMS.find((item) => item.months === months) ?? TERMS[0];
  const gross = round2(monthly * months);
  const discountAmount = round2(gross * term.discount);
  const total = round2(gross - discountAmount);

  return {
    products,
    seats,
    months,
    features: featureIds,
    lines,
    monthly,
    discountPercent: Math.round(term.discount * 100),
    discountAmount,
    total,
    perMonth: round2(total / months),
  };
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
