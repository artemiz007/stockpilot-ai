import { ensureSchema, sql, sqlOne } from "../src/lib/db";
import { hashPassword, generateToken } from "../src/lib/password";

/**
 * Grant (or create) a super-admin account.
 *
 *   bun run scripts/create-admin.ts you@example.com
 *   ADMIN_PASSWORD=... bun run scripts/create-admin.ts you@example.com
 */
async function main() {
  await ensureSchema();
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    console.error("Usage: bun run scripts/create-admin.ts <email>");
    process.exit(1);
  }

  const existing = await sqlOne<{ id: string }>(`select id from users where lower(email)=lower($1)`, [email]);
  let password = process.env.ADMIN_PASSWORD || "";

  if (existing) {
    await sql(`update users set is_super_admin=true, email_verified_at=coalesce(email_verified_at, now()) where id=$1`, [existing.id]);
    console.log(`Granted super-admin access to existing user ${email}`);
    if (password) {
      await sql(`update users set password_hash=$2 where id=$1`, [existing.id, hashPassword(password)]);
      console.log("Password updated from ADMIN_PASSWORD");
    }
  } else {
    if (!password) password = `Sp-${generateToken(6)}!`;
    await sql(
      `insert into users (email, password_hash, full_name, is_super_admin, email_verified_at)
       values ($1,$2,'Platform Admin',true,now())`,
      [email, hashPassword(password)],
    );
    console.log(`Created super-admin ${email}`);
    console.log(`Temporary password: ${password}`);
    console.log("Sign in and change it from Settings → Account immediately.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
