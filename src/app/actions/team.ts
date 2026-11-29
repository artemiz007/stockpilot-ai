"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness, requireOwner, generateToken, createSession } from "@/lib/auth";
import { sql, sqlOne, execute } from "@/lib/db";
import { inviteSchema, parseForm } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { sendTransactionalEmail } from "@/lib/mailer";

type Result = { error?: string; ok?: boolean; message?: string; inviteLink?: string };

export async function inviteMemberAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireOwner();
  if (ctx.entitlements.access !== "full") return { error: "Activate your subscription to invite team members." };

  const parsed = parseForm(inviteSchema, Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error };
  const { email, role } = parsed.data;

  const members = await sql<any>(
    `select m.id, m.role, u.email from business_members m join users u on u.id=m.user_id
     where m.business_id=$1 and m.status='active'`,
    [ctx.business.id],
  );
  if (members.length >= ctx.entitlements.staffLimit + 1) {
    return { error: `Your ${ctx.entitlements.planName} plan allows ${ctx.entitlements.staffLimit} staff account(s). Upgrade to invite more.` };
  }
  if (role === "owner" && members.some((m) => m.role === "owner" && m.email === email)) {
    return { error: "That person is already an owner." };
  }
  if (members.some((m) => m.email === email)) return { error: "That email already has access to this business." };

  const existingInvite = await sqlOne(
    `select id from invites where business_id=$1 and lower(email)=lower($2) and status='pending'`,
    [ctx.business.id, email],
  );
  if (existingInvite) return { error: "An invitation is already pending for that email." };

  const token = generateToken(24);
  await execute(
    `insert into invites (business_id, email, role, token, invited_by) values ($1,$2,$3,$4,$5)`,
    [ctx.business.id, email, role, token, ctx.user.id],
  );

  const origin = process.env.APP_ORIGIN || "http://localhost:3000";
  const link = `${origin}/invite/${token}`;
  const sent = await sendTransactionalEmail({
    to: email,
    subject: `${ctx.user.full_name || "Your team"} invited you to ${ctx.business.name} on StockPilot AI`,
    body: `You have been invited to ${ctx.business.name} as ${role}.\n\nAccept the invitation:\n${link}\n\nThe link expires in 7 days.`,
  });

  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "team.invited",
    entity: "invite",
    metadata: { email, role },
  });
  revalidatePath("/team");
  return {
    ok: true,
    message: sent ? `Invitation emailed to ${email}.` : `Invitation created. Email is not configured, so share this link manually.`,
    inviteLink: sent ? undefined : link,
  };
}

export async function updateMemberRoleAction(formData: FormData): Promise<void> {
  const ctx = await requireOwner();
  const memberId = String(formData.get("memberId") || "");
  const role = String(formData.get("role") || "staff");
  if (!["owner", "staff"].includes(role)) return;
  const member = await sqlOne<any>(
    `select id, user_id, role from business_members where id=$1 and business_id=$2`,
    [memberId, ctx.business.id],
  );
  if (!member) return;
  if (member.role === "owner" && role === "staff") {
    const owners = await sqlOne<{ count: string }>(
      `select count(*)::text as count from business_members where business_id=$1 and role='owner' and status='active'`,
      [ctx.business.id],
    );
    if (Number(owners?.count ?? 0) <= 1) return; // never leave a business ownerless
  }
  await execute(`update business_members set role=$2 where id=$1 and business_id=$3`, [memberId, role, ctx.business.id]);
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "team.role_changed",
    entity: "business_member",
    entityId: memberId,
    metadata: { role },
  });
  revalidatePath("/team");
}

export async function removeMemberAction(formData: FormData): Promise<void> {
  const ctx = await requireOwner();
  const memberId = String(formData.get("memberId") || "");
  const member = await sqlOne<any>(
    `select id, user_id, role from business_members where id=$1 and business_id=$2`,
    [memberId, ctx.business.id],
  );
  if (!member || member.user_id === ctx.user.id) return;
  await execute(`delete from business_members where id=$1 and business_id=$2`, [memberId, ctx.business.id]);
  await execute(`update sessions set business_id=null where user_id=$1 and business_id=$2`, [member.user_id, ctx.business.id]);
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "team.member_removed",
    entity: "business_member",
    entityId: memberId,
  });
  revalidatePath("/team");
}

export async function acceptInviteAction(token: string): Promise<{ error?: string; ok?: boolean }> {
  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/invite/${token}`);

  const invite = await sqlOne<any>(`select * from invites where token=$1`, [token]);
  if (!invite || invite.status !== "pending") return { error: "This invitation is invalid or has already been used." };
  if (new Date(invite.expires_at) < new Date()) return { error: "This invitation has expired. Ask the owner to send a new one." };
  if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
    return { error: `This invitation was sent to ${invite.email}. Sign in with that email to accept.` };
  }

  const business = await sqlOne<any>(`select id, status, name from businesses where id=$1`, [invite.business_id]);
  if (!business || business.status !== "active") return { error: "This business is not available." };

  const existing = await sqlOne(`select id from business_members where business_id=$1 and user_id=$2`, [business.id, user.id]);
  if (!existing) {
    await execute(
      `insert into business_members (business_id, user_id, role, status) values ($1,$2,$3,'active')`,
      [business.id, user.id, invite.role],
    );
  }
  await execute(`update invites set status='accepted' where id=$1`, [invite.id]);
  await createSession(user.id, business.id);
  await audit({
    businessId: business.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "team.invite_accepted",
  });
  redirect("/dashboard");
}

export async function revokeInviteAction(formData: FormData): Promise<void> {
  const ctx = await requireOwner();
  const id = String(formData.get("id") || "");
  await execute(`update invites set status='revoked' where id=$1 and business_id=$2`, [id, ctx.business.id]);
  revalidatePath("/team");
}
