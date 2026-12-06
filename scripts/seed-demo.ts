import { ensureSchema, sql, sqlOne } from "../src/lib/db";
import { seedSampleInventory } from "../src/lib/sample-data";
import { hashPassword } from "../src/lib/password";

/**
 * Creates (or refreshes) a demo workspace with a sample catalogue, batches,
 * expiry dates and transaction history. Safe to re-run.
 *
 *   bun run db:seed
 *   DEMO_EMAIL=you@example.com DEMO_PASSWORD=YourPass123 bun run db:seed
 */
async function main() {
  await ensureSchema();

  const email = (process.env.DEMO_EMAIL || "demo@stockpilotai.trade").toLowerCase();
  const password = process.env.DEMO_PASSWORD || "Demo1234!";
  const businessName = process.env.DEMO_BUSINESS || "Demo Fresh Mart";

  let user = await sqlOne<{ id: string }>(`select id from users where lower(email)=lower($1)`, [email]);
  if (user) {
    await sql(`update users set password_hash=$2, email_verified_at=coalesce(email_verified_at, now()) where id=$1`, [
      user.id,
      hashPassword(password),
    ]);
    console.log(`Updated demo user ${email}`);
  } else {
    user = await sqlOne<{ id: string }>(
      `insert into users (email, password_hash, full_name, email_verified_at) values ($1,$2,'Demo Owner',now()) returning id`,
      [email, hashPassword(password)],
    );
    console.log(`Created demo user ${email}`);
  }
  if (!user) throw new Error("Could not create the demo user");

  let business = await sqlOne<{ id: string }>(
    `select b.id from businesses b join business_members m on m.business_id=b.id
     where m.user_id=$1 and m.role='owner' and b.deleted_at is null limit 1`,
    [user.id],
  );

  if (!business) {
    business = await sqlOne<{ id: string }>(
      `insert into businesses (name, slug, category, timezone, currency, contact_email, onboarding_completed)
       values ($1,$2,'grocery','Asia/Dubai','AED',$3,true)
       on conflict (slug) do update set name=excluded.name returning id`,
      [businessName, `demo-${Date.now().toString(36)}`, email],
    );
    if (!business) throw new Error("Could not create the demo business");
    await sql(`insert into business_members (business_id, user_id, role, status) values ($1,$2,'owner','active')`, [
      business.id,
      user.id,
    ]);
  }

  await sql(
    `insert into notification_preferences (business_id, expiry_alert_days) values ($1,'{30,14,7,3,0}')
     on conflict (business_id) do nothing`,
    [business.id],
  );

  const plan = await sqlOne<{ id: string; trial_days: number }>(`select id, trial_days from plans where code='business'`);
  if (plan) {
    const trialEnd = new Date(Date.now() + (plan.trial_days || 14) * 86_400_000).toISOString();
    await sql(
      `insert into subscriptions (business_id, plan_id, status, billing_interval, provider, trial_ends_at, current_period_start, current_period_end)
       values ($1,$2,'trialing','month','demo',$3,now(),$3)
       on conflict (business_id) do update set status='trialing', trial_ends_at=$3, current_period_end=$3, updated_at=now()`,
      [business.id, plan.id, trialEnd],
    );
  }

  const created = await seedSampleInventory(business.id, user.id);
  console.log(created > 0 ? `Seeded ${created} sample products` : "Sample products already present — unchanged");

  const counts = await sqlOne<any>(
    `select (select count(*) from products where business_id=$1)::int as products,
            (select count(*) from inventory_batches where business_id=$1)::int as batches,
            (select count(*) from stock_transactions where business_id=$1)::int as transactions`,
    [business.id],
  );

  console.log("");
  console.log("Demo workspace ready");
  console.log(`  Email:    ${email}`);
  console.log(`  Password: ${password}`);
  console.log(`  Products: ${counts?.products}, batches: ${counts?.batches}, transactions: ${counts?.transactions}`);
  console.log("");
  console.log("Create a platform admin with: bun run scripts/create-admin.ts <email>");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
