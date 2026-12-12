/**
 * Developer tier tester access.
 *
 * Only the account(s) listed here see the tier switcher and can call the
 * switch action. This is not a subscription plan or a paid feature; it exists
 * so the developer can try every plan without a payment.
 *
 * Override the list with DEV_TESTER_EMAILS (comma separated) if needed.
 * Never include a customer address.
 */

export const DEFAULT_DEV_TESTER_EMAIL = "dev@stockpilotai.trade";

export function devTesterEmails(): string[] {
  const raw = process.env.DEV_TESTER_EMAILS || DEFAULT_DEV_TESTER_EMAIL;
  return raw
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.includes("@"));
}

export function isDevTester(user: { email?: string | null } | null | undefined): boolean {
  const email = user?.email?.trim().toLowerCase();
  if (!email) return false;
  return devTesterEmails().includes(email);
}
