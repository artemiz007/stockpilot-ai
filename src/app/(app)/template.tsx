/**
 * Re-mounted by the App Router on every navigation inside the signed-in app,
 * so each page animates in instead of popping. The animation and its
 * reduced-motion opt-out live in globals.css.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
