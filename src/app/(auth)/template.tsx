/**
 * Re-mounted on every navigation between the sign-in screens, so each page
 * fades and lifts in instead of popping.
 */
export default function AuthTemplate({ children }: { children: React.ReactNode }) {
  return <div className="route-fade">{children}</div>;
}
