import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

/**
 * Runs the real schema against a real PostgreSQL engine (WASM build) and asserts
 * the invariants the application relies on: tenant separation, plan seeds,
 * immutability of the ledger and alert deduplication.
 */

let db: PGlite;
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const PRODUCT_A = "44444444-4444-4444-8444-444444444444";
const PRODUCT_B = "55555555-5555-4555-8555-555555555555";
const BATCH_A = "66666666-6666-4666-8666-666666666666";
const TX_A = "77777777-7777-4777-8777-777777777777";

beforeAll(async () => {
  db = await PGlite.create();
  const schema = await fs.readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  await db.exec(schema);
  const seed = await fs.readFile(path.join(process.cwd(), "db", "seed.sql"), "utf8");
  await db.exec(seed);

  await db.query(
    `insert into users (id, email, password_hash, full_name) values ($1, 'owner@a.com', 'scrypt:x:y', 'Owner A')`,
    [USER],
  );
  await db.query(
    `insert into businesses (id, name, slug) values ($1,'Business A','business-a'), ($2,'Business B','business-b')`,
    [A, B],
  );
  await db.query(
    `insert into business_members (business_id, user_id, role) values ($1,$2,'owner')`,
    [A, USER],
  );
  await db.query(
    `insert into products (id, business_id, name, sku, unit, purchase_price, min_stock, current_quantity)
     values ($1,$2,'Milk','MILK-1','carton',6.5,10,4), ($3,$4,'Milk','MILK-1','carton',6.5,10,99)`,
    [PRODUCT_A, A, PRODUCT_B, B],
  );
  await db.query(
    `insert into inventory_batches (id, business_id, product_id, batch_number, quantity, unit_cost, expiry_date)
     values ($1,$2,$3,'B1',4,6.5,current_date - 2)`,
    [BATCH_A, A, PRODUCT_A],
  );
  await db.query(
    `insert into stock_transactions (id, business_id, product_id, batch_id, type, quantity, unit_cost)
     values ($1,$2,$3,$4,'received',4,6.5)`,
    [TX_A, A, PRODUCT_A, BATCH_A],
  );
});

describe("schema + seeds", () => {
  it("creates the three subscription plans with the required prices", async () => {
    const { rows } = await db.query<any>(
      `select code, monthly_price::float as price, annual_price::float as annual, currency, product_limit
       from plans order by sort_order`,
    );
    expect(rows.map((r) => r.code)).toEqual(["starter", "business", "professional"]);
    // Paddle's live catalog charges USD: 15/29/59 monthly, 150/290/590 annual.
    expect(rows.map((r) => r.price)).toEqual([15, 29, 59]);
    expect(rows.map((r) => r.annual)).toEqual([150, 290, 590]);
    expect(rows.every((r) => r.currency === "USD")).toBe(true);
    expect(rows[0].product_limit).toBe(100);
    expect(rows[2].product_limit).toBe(10000);
  });

  it("seeds the FAQ knowledge base", async () => {
    const { rows } = await db.query<any>(`select count(*)::int as c from faq_articles`);
    expect(rows[0].c).toBeGreaterThan(5);
  });
});

describe("tenant isolation at the data layer", () => {
  it("allows the same SKU in different businesses but not within one", async () => {
    const { rows } = await db.query<any>(`select count(*)::int as c from products where sku='MILK-1'`);
    expect(rows[0].c).toBe(2);

    await expect(
      db.query(`insert into products (business_id, name, sku) values ($1,'Milk duplicate','MILK-1')`, [A]),
    ).rejects.toThrow();
  });

  it("scopes product queries by business id", async () => {
    const { rows } = await db.query<any>(`select current_quantity::float as q from products where business_id=$1`, [A]);
    expect(rows).toHaveLength(1);
    expect(rows[0].q).toBe(4);
  });

  it("keeps audit rows bound to their business", async () => {
    await db.query(`insert into audit_logs (business_id, action) values ($1,'product.created')`, [A]);
    const { rows } = await db.query<any>(`select count(*)::int as c from audit_logs where business_id=$1`, [B]);
    expect(rows[0].c).toBe(0);
  });

  it("prevents a member from another business being created for the same user pair twice", async () => {
    await expect(
      db.query(`insert into business_members (business_id, user_id, role) values ($1,$2,'staff')`, [A, USER]),
    ).rejects.toThrow();
  });
});

describe("stock ledger integrity", () => {
  it("rejects updates and deletes on stock transactions", async () => {
    await expect(
      db.query(`update stock_transactions set quantity = 999 where id=$1`, [TX_A]),
    ).rejects.toThrow(/immutable/);
    await expect(db.query(`delete from stock_transactions where id=$1`, [TX_A])).rejects.toThrow(/immutable/);
  });

  it("rejects negative or zero movement quantities", async () => {
    await expect(
      db.query(
        `insert into stock_transactions (business_id, product_id, type, quantity) values ($1,$2,'adjustment',0)`,
        [A, PRODUCT_A],
      ),
    ).rejects.toThrow();
  });

  it("computes low-stock rows with the same predicate the app uses", async () => {
    const { rows } = await db.query<any>(
      `select name, current_quantity::float as q from products
       where business_id=$1 and deleted_at is null and min_stock > 0 and current_quantity <= min_stock`,
      [A],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].q).toBe(4);
  });
});

describe("alert deduplication", () => {
  it("allows only one alert per business and dedupe key", async () => {
    await db.query(
      `insert into stock_alerts (business_id, product_id, type, dedupe_key, message)
       values ($1,$2::uuid,'low_stock','low_stock:' || $2::text, 'first')`,
      [A, PRODUCT_A],
    );
    const { rows } = await db.query<any>(
      `insert into stock_alerts (business_id, product_id, type, dedupe_key, message)
       values ($1,$2::uuid,'low_stock','low_stock:' || $2::text, 'second')
       on conflict (business_id, dedupe_key) do nothing returning id`,
      [A, PRODUCT_A],
    );
    expect(rows).toHaveLength(0);

    const count = await db.query<any>(`select count(*)::int as c from stock_alerts where business_id=$1`, [A]);
    expect(count.rows[0].c).toBe(1);
  });
});

describe("automation job claims", () => {
  it("claims a job key once so parallel runs cannot double-send notifications", async () => {
    const first = await db.query<any>(
      `insert into automation_jobs (name, run_key, business_id) values ('expiry_scan','expiry_scan:2026-11-27',$1)
       on conflict (name, run_key) do nothing returning id`,
      [A],
    );
    const second = await db.query<any>(
      `insert into automation_jobs (name, run_key, business_id) values ('expiry_scan','expiry_scan:2026-11-27',$1)
       on conflict (name, run_key) do nothing returning id`,
      [A],
    );
    expect(first.rows).toHaveLength(1);
    expect(second.rows).toHaveLength(0);
  });
});

describe("payment idempotency", () => {
  it("records a provider event only once", async () => {
    const payload = JSON.stringify({ id: "evt_1" });
    const first = await db.query<any>(
      `insert into payment_events (provider, event_id, type, payload) values ('stripe','evt_1','invoice.paid',$1)
       on conflict (provider, event_id) do nothing returning id`,
      [payload],
    );
    const second = await db.query<any>(
      `insert into payment_events (provider, event_id, type, payload) values ('stripe','evt_1','invoice.paid',$1)
       on conflict (provider, event_id) do nothing returning id`,
      [payload],
    );
    expect(first.rows).toHaveLength(1);
    expect(second.rows).toHaveLength(0);
  });
});
