import { ensureSchema, sql, sqlOne, execute } from "../src/lib/db";
import { hashPassword, generateToken } from "../src/lib/password";
import { nextPeriodEnd, slugify } from "../src/lib/domain";
import { seedSampleInventory } from "../src/lib/sample-data";

/**
 * Create (or repair) the hidden developer test account.
 *
 *   bun run scripts/create-dev-account.ts
 *   DEV_PASSWORD='...' bun run scripts/create-dev-account.ts
 *   bun run scripts/create-dev-account.ts someone@example.com
 *
 * The account gets its own workspace and an active test subscription that is
 * not backed by a card provider. Use this for local development only.
 */
const DEFAULT_EMAIL = "dev@stockpilotai.trade";
const BUSINESS_NAME = "Developer Test Lab";

async function main() {
  await ensureSchema();

  const email = (process.argv[2] || process.env.DEV_EMAIL || DEFAULT_EMAIL).trim().toLowerCase();
  if (!email.includes("@")) {
    console.error("Usage: bun run scripts/create-dev-account.ts <email>");
    process.exit(1);
  }

  let password = process.env.DEV_PASSWORD || "";
  let printedPassword = "";

  const existingUser = await sqlOne<{ id: string }>(`select id from users where lower(email)=lower($1)`, [email]);
  let userId: string;

  if (existingUser) {
    userId = existingUser.id;
    await execute(
      `update users set email_verified_at = coalesce(email_verified_at, now()), full_name = case when full_name = '' then 'Developer Tester' else full_name end where id=$1`,
      [userId],
    );
    if (password) {
      await execute(`update users set password_hash=$2 where id=$1`, [userId, hashPassword(password)]);
      console.log("Password updated from DEV_PASSWORD.");
    } else {
      console.log(`Developer account already exists: ${email}`);
    }
  } else {
    if (!password) {
      password = `Sp-${generateToken(6)}!`;
      printedPassword = password;
    }
    const created = await sqlOne<{ id: string }>(
      `insert into users (email, password_hash, full_name, is_super_admin, email_verified_at)
       values ($1,$2,'Developer Tester',false,now()) returning id`,
      [email, hashPassword(password)],
    );
    if (!created) throw new Error("Could not create the user");
    userId = created.id;
    console.log(`Created developer account: ${email}`);
  }

  // Reuse an existing workspace for this user, or create the test lab.
  const membership = await sqlOne<{ business_id: string }>(
    `select business_id from business_members where user_id=$1 and role='owner' order by created_at asc limit 1`,
    [userId],
  );
  let businessId = membership?.business_id;

  if (!businessId) {
    let slug = slugify(BUSINESS_NAME);
    const clash = await sqlOne<{ id: string }>(`select id from businesses where slug=$1`, [slug]);
    if (clash) slug = `${slug}-${generateToken(3).toLowerCase()}`;

    const business = await sqlOne<{ id: string }>(
      `insert into businesses (name, slug, category, country, timezone, currency, status, onboarding_completed)
       values ($1,$2,'retail','US','UTC','USD','active',true) returning id`,
      [BUSINESS_NAME, slug],
    );
    if (!business) throw new Error("Could not create the test workspace");
    businessId = business.id;
    await execute(
      `insert into business_members (business_id, user_id, role, status) values ($1,$2,'owner','active')`,
      [businessId, userId],
    );
    console.log(`Created workspace: ${BUSINESS_NAME}`);
  }

  const plan = await sqlOne<{ id: string; code: string }>(
    `select id, code from plans where code='professional' and is_active=true`,
  );
  if (!plan) throw new Error("Plan 'professional' is missing. Run db:migrate first.");

  const now = new Date();
  const end = nextPeriodEnd(now, "month");
  await execute(
    `insert into subscriptions (business_id, plan_id, status, billing_interval, provider,
        trial_ends_at, current_period_start, current_period_end, cancel_at_period_end)
     values ($1,$2,'active','month','devtest',null,$3,$4,false)
     on conflict (business_id) do update set
       plan_id=$2, status='active', billing_interval='month', provider='devtest',
       trial_ends_at=null, current_period_start=$3, current_period_end=$4,
       cancel_at_period_end=false, canceled_at=null, updated_at=now()`,
    [businessId, plan.id, now.toISOString(), end.toISOString()],
  );

  await execute(
    `insert into notification_preferences (business_id) values ($1) on conflict (business_id) do nothing`,
    [businessId],
  );

  const seeded = await seedSampleInventory(businessId, userId);
  const counts = await sqlOne<any>(
    `select (select count(*) from products where business_id=$1)::int as products,
            (select count(*) from inventory_batches where business_id=$1)::int as batches,
            (select count(*) from stock_transactions where business_id=$1)::int as transactions`,
    [businessId],
  );

  console.log("");
  console.log("Developer account ready.");
  console.log(`  Email:    ${email}`);
  if (printedPassword) console.log(`  Password: ${printedPassword}`);
  else if (password) console.log("  Password: (the value you passed in DEV_PASSWORD)");
  else console.log("  Password: unchanged (you already know it)");
  console.log("  Plan:     Professional (test subscription, no payment)");
  console.log(`  Inventory: ${counts?.products ?? 0} products, ${counts?.batches ?? 0} batches, ${counts?.transactions ?? 0} transactions${seeded > 0 ? " (sample data added)" : ""}`);
  console.log("");
  console.log("Use this developer account for local testing only.");

  const total = await sqlOne<{ count: string }>(`select count(*)::text as count from users`);
  console.log(`Total users in this database: ${total?.count ?? "?"}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
