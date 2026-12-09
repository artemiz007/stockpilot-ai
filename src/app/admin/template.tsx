/**
 * Re-mounted by the App Router on every navigation between admin screens,
 * so each page fades and lifts in instead of popping.
 * The animation and its reduced-motion opt-out live in globals.css.
 */
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="route-fade">{children}</div>;
}
