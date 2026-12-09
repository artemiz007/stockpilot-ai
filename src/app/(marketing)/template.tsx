/**
 * Re-mounted on every navigation between the public pages, so each page fades
 * and lifts in instead of popping.
 */
export default function MarketingTemplate({ children }: { children: React.ReactNode }) {
  return <div className="route-fade">{children}</div>;
}
