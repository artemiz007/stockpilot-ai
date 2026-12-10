import "server-only";
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { generateToken, hashPassword, verifyPassword } from "@/lib/password";
import { redirect } from "next/navigation";
import { sql, sqlOne, execute } from "@/lib/db";
import { computeEntitlements, type Entitlements, type SubscriptionStatus } from "@/lib/domain";

const COOKIE = "sp_session";
const SESSION_DAYS = 30;

export type AuthUser = {
  id: string;
  email: string;
  full_name: string;
  is_super_admin: boolean;
  email_verified_at: string | null;
};

export type Membership = {
  business_id: string;
  role: "owner" | "staff";
  status: string;
};

export type BusinessContext = {
  user: AuthUser;
  membership: Membership;
  business: {
    id: string;
    name: string;
    slug: string;
    category: string;
    timezone: string;
    currency: string;
    tax_number: string | null;
    country: string;
    status: string;
    onboarding_completed: boolean;
    contact_email: string | null;
    contact_phone: string | null;
    address: string | null;
  };
  plan: any | null;
  subscription: any | null;
  entitlements: Entitlements;
};

/* ---------------------------------------------------------------- secrets */

function hmac(value: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET is not configured (set a random 32+ character value in .env)");
  }
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

export { generateToken, hashPassword, verifyPassword };

/* --------------------------------------------------------------- sessions */

export async function createSession(userId: string, businessId: string | null): Promise<string> {
  const token = generateToken();
  const meta = await headers().catch(() => null);
  const ip = meta?.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const ua = meta?.get("user-agent") ?? null;
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sql(
    `insert into sessions (token_hash, user_id, business_id, ip, user_agent, expires_at)
     values ($1,$2,$3,$4,$5,$6)`,
    [hmac(token), userId, businessId, ip, ua, expires.toISOString()],
  );
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.APP_ORIGIN?.startsWith("https"),
    path: "/",
    expires,
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await execute(`delete from sessions where token_hash = $1`, [hmac(token)]);
  jar.delete(COOKIE);
}

export async function getSessionRow() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const row = await sqlOne<{ id: string; user_id: string; business_id: string | null }>(
    `select id, user_id, business_id from sessions where token_hash = $1 and expires_at > now()`,
    [hmac(token)],
  );
  return row;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await getSessionRow();
  if (!session) return null;
  const user = await sqlOne<AuthUser>(
    `select id, email, full_name, is_super_admin, email_verified_at from users where id = $1`,
    [session.user_id],
  );
  return user ?? null;
}

/** Every business the user belongs to (owners may have one in MVP, staff belong to one). */
export async function listMemberships(userId: string) {
  return sql<Membership & { business_name: string }>(
    `select m.business_id, m.role, m.status, b.name as business_name
     from business_members m join businesses b on b.id = m.business_id
     where m.user_id = $1 and m.status = 'active' and b.deleted_at is null and b.status = 'active'
     order by m.created_at asc`,
    [userId],
  );
}

export async function loadEntitlements(businessId: string): Promise<{
  plan: any | null;
  subscription: any | null;
  entitlements: Entitlements;
}> {
  const row = await sqlOne<any>(
    `select s.*, p.id as plan_id, p.code, p.name as plan_name, p.product_limit, p.staff_limit,
            p.ai_enabled, p.whatsapp_enabled, p.advanced_analytics, p.team_chat_enabled, p.trial_days, p.monthly_price, p.annual_price, p.currency as plan_currency
     from subscriptions s join plans p on p.id = s.plan_id
     where s.business_id = $1`,
    [businessId],
  );
  if (!row) {
    return { plan: null, subscription: null, entitlements: computeEntitlements(null, null) };
  }
  const plan = {
    code: row.code,
    name: row.plan_name,
    product_limit: row.product_limit,
    staff_limit: row.staff_limit,
    ai_enabled: row.ai_enabled,
    whatsapp_enabled: row.whatsapp_enabled,
    advanced_analytics: row.advanced_analytics,
    team_chat_enabled: row.team_chat_enabled,
    trial_days: row.trial_days,
    monthly_price: Number(row.monthly_price),
    annual_price: Number(row.annual_price),
    currency: row.plan_currency,
  };
  const subscription = { ...row, status: row.status as SubscriptionStatus };
  return { plan, subscription, entitlements: computeEntitlements(plan, subscription) };
}

/** Full tenant context or null. Never trust ids from the request body — this is the single source. */
export async function getBusinessContext(): Promise<BusinessContext | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const session = await getSessionRow();
  const memberships = await listMemberships(user.id);
  if (memberships.length === 0) return null;
  const preferred = memberships.find((m) => m.business_id === session?.business_id) ?? memberships[0];
  const business = await sqlOne<any>(
    `select id, name, slug, category, timezone, currency, tax_number, country, status, onboarding_completed,
            contact_email, contact_phone, address
     from businesses where id = $1 and deleted_at is null`,
    [preferred.business_id],
  );
  if (!business) return null;
  const { plan, subscription, entitlements } = await loadEntitlements(business.id);
  return {
    user,
    membership: { business_id: preferred.business_id, role: preferred.role, status: preferred.status },
    business,
    plan,
    subscription,
    entitlements,
  };
}

export async function requireBusiness(): Promise<BusinessContext> {
  const ctx = await getBusinessContext();
  if (!ctx) {
    const user = await getCurrentUser();
    redirect(user ? "/onboarding" : "/login");
  }
  if (ctx.business.status === "suspended") redirect("/suspended");
  return ctx;
}

export async function requireOwner(): Promise<BusinessContext> {
  const ctx = await requireBusiness();
  if (ctx.membership.role !== "owner") redirect("/dashboard?error=owner_only");
  return ctx;
}

export async function requireSuperAdmin(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!user.is_super_admin) redirect("/dashboard?error=forbidden");
  return user;
}

export function isOwner(ctx: BusinessContext): boolean {
  return ctx.membership.role === "owner";
}

export function assertCanManageBilling(ctx: BusinessContext): void {
  if (ctx.membership.role !== "owner") throw new Error("Only the business owner can manage billing");
}
