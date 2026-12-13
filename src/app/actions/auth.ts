"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { sql, sqlOne, execute } from "@/lib/db";
import { createSession, destroySession, generateToken, hashPassword, verifyPassword, listMemberships } from "@/lib/auth";
import { loginSchema, registerSchema } from "@/lib/validation";
import { rateLimit, audit } from "@/lib/audit";
import { sendTransactionalEmail } from "@/lib/mailer";

type Result = { error?: string; ok?: boolean; devLink?: string };

async function clientIp(): Promise<string> {
  const h = await headers().catch(() => null);
  return h?.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function registerAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ip = await clientIp();
  const limit = await rateLimit(`register:${ip}`, 10, 3600);
  if (!limit.ok) return { error: "Too many attempts from this network. Please try again later." };

  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid details" };
  const { fullName, email, password } = parsed.data;

  const existing = await sqlOne<{ id: string }>(`select id from users where lower(email) = lower($1)`, [email]);
  if (existing) return { error: "An account with this email already exists. Try signing in instead." };

  const verificationToken = generateToken(24);
  const user = await sqlOne<{ id: string }>(
    `insert into users (email, password_hash, full_name, verification_token) values ($1,$2,$3,$4) returning id`,
    [email, hashPassword(password), fullName, verificationToken],
  );
  if (!user) return { error: "Could not create your account. Please try again." };

  const memberships = await listMemberships(user.id);
  await createSession(user.id, memberships[0]?.business_id ?? null);
  await audit({ actorId: user.id, actorEmail: email, action: "auth.register", ip });

  const origin = process.env.APP_ORIGIN || "http://localhost:3000";
  await sendTransactionalEmail({
    to: email,
    subject: "Verify your StockPilot AI email",
    body: `Welcome to StockPilot AI, ${fullName}.\n\nConfirm your email address:\n${origin}/verify-email?token=${verificationToken}\n\nIf you did not create this account you can ignore this message.`,
  });

  redirect("/onboarding");
}

export async function loginAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ip = await clientIp();
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid details" };
  const { email, password } = parsed.data;

  const limit = await rateLimit(`login:${email.toLowerCase()}:${ip}`, 10, 600);
  if (!limit.ok) return { error: "Too many sign-in attempts. Wait a few minutes and try again." };

  const user = await sqlOne<{ id: string; password_hash: string; is_super_admin: boolean; email_verified_at: string | null; suspended_at: string | null }>(
    `select id, password_hash, is_super_admin, email_verified_at, suspended_at from users where lower(email) = lower($1)`,
    [email],
  );
  if (!user || !verifyPassword(password, user.password_hash)) {
    await audit({ action: "auth.login_failed", actorEmail: email, ip });
    return { error: "Email or password is incorrect." };
  }
  if (user.suspended_at) {
    await audit({ action: "auth.login_blocked", actorId: user.id, actorEmail: email, ip });
    return { error: "This account is suspended. Contact support@stockpilotai.trade to resolve it." };
  }

  await execute(`update users set last_login_at = now() where id = $1`, [user.id]);
  const memberships = await listMemberships(user.id);
  await createSession(user.id, memberships[0]?.business_id ?? null);
  await audit({ actorId: user.id, actorEmail: email, action: "auth.login", ip, businessId: memberships[0]?.business_id ?? null });

  const next = String(formData.get("next") || "");
  if (next.startsWith("/") && !next.startsWith("//")) redirect(next);
  if (user.is_super_admin) redirect("/admin");
  if (memberships.length === 0) redirect("/onboarding");
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

export async function forgotPasswordAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return { error: "Enter a valid email address" };
  const limit = await rateLimit(`forgot:${email}`, 5, 3600);
  if (!limit.ok) return { error: "Too many reset requests. Check your inbox or try again later." };

  const user = await sqlOne<{ id: string; full_name: string }>(`select id, full_name from users where lower(email)=lower($1)`, [email]);
  if (!user) {
    return { ok: true }; // do not reveal whether the account exists
  }
  const token = generateToken(24);
  await execute(`update users set reset_token=$2, reset_expires_at=now() + interval '1 hour' where id=$1`, [user.id, token]);
  const origin = process.env.APP_ORIGIN || "http://localhost:3000";
  const link = `${origin}/reset-password?token=${token}`;
  const sent = await sendTransactionalEmail({
    to: email,
    subject: "Reset your StockPilot AI password",
    body: `Hi ${user.full_name || "there"},\n\nReset your password (valid for 1 hour):\n${link}\n\nIf you did not request this, no action is needed.`,
  });
  await audit({ actorId: user.id, actorEmail: email, action: "auth.password_reset_requested" });
  // Never expose a reset token outside development, even if the email provider fails.
  const devLink = process.env.NODE_ENV !== "production" && !sent ? link : undefined;
  if (!sent && process.env.NODE_ENV === "production") {
    console.error("[auth] password reset email could not be sent; link withheld");
  }
  return { ok: true, devLink };
}

export async function resetPasswordAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirm") || "");
  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password))
    return { error: "Use at least 8 characters including a letter and a number." };
  if (password !== confirm) return { error: "Passwords do not match." };

  const user = await sqlOne<{ id: string }>(
    `select id from users where reset_token=$1 and reset_expires_at > now()`,
    [token],
  );
  if (!user) return { error: "This reset link is invalid or has expired. Request a new one." };

  await execute(
    `update users set password_hash=$2, reset_token=null, reset_expires_at=null, updated_at=now() where id=$1`,
    [user.id, hashPassword(password)],
  );
  await execute(`delete from sessions where user_id=$1`, [user.id]);
  await audit({ actorId: user.id, action: "auth.password_reset_completed" });
  redirect("/login?reset=1");
}

export async function verifyEmailAction(token: string): Promise<{ ok: boolean }> {
  if (!token) return { ok: false };
  const updated = await execute(
    `update users set email_verified_at=now(), verification_token=null where verification_token=$1`,
    [token],
  );
  return { ok: updated > 0 };
}

export async function resendVerificationAction(): Promise<Result> {
  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in first" };
  if (user.email_verified_at) return { ok: true };
  const token = generateToken(24);
  await execute(`update users set verification_token=$2 where id=$1`, [user.id, token]);
  const origin = process.env.APP_ORIGIN || "http://localhost:3000";
  await sendTransactionalEmail({
    to: user.email,
    subject: "Verify your StockPilot AI email",
    body: `Confirm your email address:\n${origin}/verify-email?token=${token}`,
  });
  return { ok: true };
}

export async function updateProfileAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in first" };
  const fullName = String(formData.get("fullName") || "").trim();
  if (fullName.length < 2) return { error: "Enter your name" };
  await execute(`update users set full_name=$2, updated_at=now() where id=$1`, [user.id, fullName]);
  await audit({ actorId: user.id, actorEmail: user.email, action: "auth.profile_updated" });
  return { ok: true };
}

export async function changePasswordAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in first" };
  const current = String(formData.get("current") || "");
  const next = String(formData.get("next") || "");
  if (next.length < 8) return { error: "New password must be at least 8 characters" };
  const row = await sqlOne<{ password_hash: string }>(`select password_hash from users where id=$1`, [user.id]);
  if (!row || !verifyPassword(current, row.password_hash)) return { error: "Current password is incorrect" };
  await execute(`update users set password_hash=$2, updated_at=now() where id=$1`, [user.id, hashPassword(next)]);
  await execute(`delete from sessions where user_id=$1`, [user.id]);
  await audit({ actorId: user.id, actorEmail: user.email, action: "auth.password_changed" });
  redirect("/login?changed=1");
}
