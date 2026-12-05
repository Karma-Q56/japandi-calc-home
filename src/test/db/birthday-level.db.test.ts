// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createPgRepos } from "../../server/repos/pg";
import {
  appUrl,
  asApp,
  cleanup,
  connect,
  dbTestsEnabled,
  makeGuest,
  makeMembership,
  makeRestaurant,
  newFixtures,
  type DbConnections,
  type Fixtures,
} from "../db-fixture";

// The same driver swap as the other server-code database tests: real SQL and row security
// over the app_user role with the standard Postgres driver.
vi.mock("../../server/db", async () => {
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { sql: q } = await import("drizzle-orm");
  const postgres = (await import("postgres")).default;
  return {
    withContext: async (
      context: { databaseUrl: string; restaurantId?: string | null; customerId?: string | null; isOperator?: boolean },
      callback: (transaction: unknown) => Promise<unknown>,
    ) => {
      const client = postgres(context.databaseUrl, { max: 1, prepare: false });
      try {
        const database = drizzle(client);
        return await database.transaction(async (transaction) => {
          await transaction.execute(q`
            select set_config('app.restaurant_id', ${context.restaurantId ?? ""}, true),
                   set_config('app.customer_id', ${context.customerId ?? ""}, true),
                   set_config('app.is_operator', ${context.isOperator ? "true" : "false"}, true)
          `);
          return callback({ execute: async (query: unknown) => ({ rows: await transaction.execute(query as never) }) } as never);
        });
      } finally {
        await client.end();
      }
    },
  };
});

const code = readFileSync(join(process.cwd(), "db/migrations/0048_guest_birthday_dev.sql"), "utf8").replace(/--.*$/gm, "");

describe("0048_guest_birthday_dev migration (text)", () => {
  it("is security definer with a locked search path, revoked from public, granted to the app, and checks the guest", () => {
    expect(code).toMatch(/function set_my_birthday\(p_customer uuid, p_month integer, p_day integer\)\s+returns text\s+language plpgsql security definer set search_path = public, pg_temp/);
    expect(code).toMatch(/revoke all on function set_my_birthday\(uuid, integer, integer\) from public/);
    expect(code).toMatch(/grant execute on function set_my_birthday\(uuid, integer, integer\) to app_user/);
    expect(code).toMatch(/if app_customer\(\) is distinct from p_customer then/);
  });
});

describe.skipIf(!dbTestsEnabled)("guest birthday (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();

  beforeAll(() => {
    db = connect();
  });
  afterAll(async () => {
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  const setBirthday = (asCustomer: string, customer: string, month: number, day: number) =>
    asApp(db.app, { customerId: asCustomer }, (tx) => tx`select set_my_birthday(${customer}::uuid, ${month}, ${day}) as outcome`, { rollback: false })
      .then((rows) => rows[0]!["outcome"] as string);

  it("saves once, keeps the first date, and refuses impossible dates", async () => {
    const guest = await makeGuest(db.owner, fixtures);
    await expect(setBirthday(guest.id, guest.id, 2, 30)).rejects.toThrow();
    expect(await setBirthday(guest.id, guest.id, 2, 29)).toBe("saved");
    const [row] = await db.owner`select to_char(birthday, 'MM-DD') as md from customer where id = ${guest.id}`;
    expect(row!["md"]).toBe("02-29");
    expect(await setBirthday(guest.id, guest.id, 2, 29)).toBe("unchanged");
    expect(await setBirthday(guest.id, guest.id, 7, 4)).toBe("already_set");
    const [after] = await db.owner`select to_char(birthday, 'MM-DD') as md from customer where id = ${guest.id}`;
    expect(after!["md"]).toBe("02-29");
  });

  it("refuses to set another guest's birthday", async () => {
    const me = await makeGuest(db.owner, fixtures);
    const other = await makeGuest(db.owner, fixtures);
    await expect(setBirthday(me.id, other.id, 5, 5)).rejects.toThrow();
    const [row] = await db.owner`select birthday from customer where id = ${other.id}`;
    expect(row!["birthday"]).toBeNull();
  });
});

describe.skipIf(!dbTestsEnabled)("live card level and birthday flag (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();

  beforeAll(() => {
    db = connect();
  });
  afterAll(async () => {
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  it("shows the level on Growth from visits in the last 90 days, and none on Starter", async () => {
    const growth = await makeRestaurant(db.owner, fixtures, { status: "active" });
    const starter = await makeRestaurant(db.owner, fixtures, { status: "active" });
    await db.owner`update restaurant set plan = 'managed', tiers = '{"regular":3,"vip":8}' where id = ${growth.id}`;
    const guest = await makeGuest(db.owner, fixtures);
    const m = await makeMembership(db.owner, growth.id, guest.id);
    await makeMembership(db.owner, starter.id, guest.id);
    for (const daysAgo of [1, 10, 20, 120]) {
      await db.owner`insert into stamp_event (restaurant_id, membership_id, status, idempotency_key, created_at)
        values (${growth.id}, ${m}, 'valid', ${`k-${m}-${daysAgo}`}, now() - make_interval(days => ${daysAgo}))`;
    }
    const repos = createPgRepos({ databaseUrl: appUrl ?? "" });
    const card = await repos.getCard(growth.slug!, guest.id);
    expect(card?.level).toEqual({ tier: "regular", visits: 3, nextTier: "vip", visitsToNext: 5 });
    expect(card?.customer.hasBirthday).toBe(false);
    const plain = await repos.getCard(starter.slug!, guest.id);
    expect(plain?.level).toBeNull();
  });
});
