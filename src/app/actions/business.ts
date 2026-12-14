"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, getSessionRow, listMemberships } from "@/lib/auth";
import { execute } from "@/lib/db";
import { audit } from "@/lib/audit";

/**
 * Switch the active business of the current session.
 * The target is checked against the user's own memberships, so a hand-made
 * request cannot open a business the user does not belong to.
 */
export async function switchBusinessAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const session = await getSessionRow();
  if (!session) redirect("/login");

  const businessId = String(formData.get("businessId") || "");
  const memberships = await listMemberships(user.id);
  const target = memberships.find((m) => m.business_id === businessId);
  if (!target) redirect("/dashboard?error=no_access");

  if (session.business_id !== target.business_id) {
    await execute(`update sessions set business_id=$1 where id=$2 and user_id=$3`, [
      target.business_id,
      session.id,
      user.id,
    ]);
    await audit({
      businessId: target.business_id,
      actorId: user.id,
      actorEmail: user.email,
      action: "business.switched",
      entity: "business",
      entityId: target.business_id,
    });
  }

  // Every page reads the tenant from the session. The caller refreshes the
  // current page, because a redirect to the page you are on does not reload it.
  revalidatePath("/", "layout");
}
