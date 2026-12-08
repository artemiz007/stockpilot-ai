/**
 * Re-mounted by the App Router on every navigation inside the public site,
 * so each page fades and lifts in instead of popping.
 * The animation and its reduced-motion opt-out live in globals.css.
 */
export default function MarketingTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
