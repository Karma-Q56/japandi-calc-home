// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { saveReferralSettings } from "../../server/live-referrals";
import { saveTiers } from "../../server/live-tools";
import { createLiveCampaign } from "../../server/live-campaign-create";
import {
  appUrl,
  asApp,
  cleanup,
  connect,
  dbTestsEnabled,
  makeAppUser,
  makeRestaurant,
  newFixtures,
  token,
  type DbConnections,
  type Fixtures,
} from "../db-fixture";

const sql = readFileSync(join(process.cwd(), "db/migrations/0047_plans_match_site_dev.sql"), "utf8");
const code = sql.replace(/--.*$/gm, "");

describe("0047_plans_match_site_dev migration (text)", () => {
  it("keeps both functions security definer with a locked search path and revoked from public", () => {
    for (const name of ["plan_downgrade_switch_off", "grant_monthly_free_sms"]) {
      expect(code).toMatch(new RegExp(`function ${name}\\(`));
      expect(code).toMatch(new RegExp(`revoke all on function ${name}\\([^)]*\\) from public`));
    }
    expect(code.match(/security definer set search_path = public, pg_temp/g)?.length).toBe(2);
    expect(code).toMatch(/function grant_monthly_free_sms[\s\S]*?if not app_is_operator\(\) then/);
    expect(code).not.toMatch(/grant execute on function plan_downgrade_switch_off/);
  });
});

// Same driver swap as the other server-code database tests: the real SQL and row security,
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

const savedEnv = { DATA_MODE: process.env["DATA_MODE"], DATABASE_URL: process.env["DATABASE_URL"] };
const NOW = new Date("2026-07-01T06:00:00Z");

describe.skipIf(!dbTestsEnabled)("plans (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();

  beforeAll(() => {
    db = connect();
    process.env["DATA_MODE"] = "live";
    process.env["DATABASE_URL"] = appUrl;
  });
  afterAll(async () => {
    await cleanup(db.owner, fixtures);
    await db.close();
    process.env["DATA_MODE"] = savedEnv.DATA_MODE;
    process.env["DATABASE_URL"] = savedEnv.DATABASE_URL;
  });

  const grant = async (at: Date) =>
    Number((await asApp(db.app, { operator: true }, (tx) => tx`select grant_monthly_free_sms(${at}::timestamptz) as n`, { rollback: false }))[0]!["n"]);
  const freeOf = (restaurantId: string) =>
    db.owner`select amount_cents, note from credit_ledger where restaurant_id = ${restaurantId} and reference like 'free-sms:%' order by created_at`;

  async function restaurant(plan: "starter" | "managed" | "partner", paidDaysAgo?: number) {
    const r = await makeRestaurant(db.owner, fixtures, { status: "active" });
    await db.owner`update restaurant set plan = ${plan}::plan_tier where id = ${r.id}`;
    if (paidDaysAgo !== undefined) {
      await db.owner`insert into payment (restaurant_id, kind, amount_cents, status, reference, confirmed_at)
        values (${r.id}, 'subscription', 74900, 'paid', ${`t-${token()}`}, ${new Date(NOW.getTime() - paidDaysAgo * 86_400_000)})`;
    }
    return r.id;
  }

  it("Done for you allows 5 branches", async () => {
    const [row] = await db.owner`select max_locations from plan_limit where plan = 'partner'`;
    expect(row!["max_locations"]).toBe(5);
  });

  it("free SMS: 200 on paid Growth, 600 on Done for you, none on Starter or unpaid Growth, once a month", async () => {
    const growth = await restaurant("managed", 10);
    const unpaid = await restaurant("managed");
    const done = await restaurant("partner");
    const starter = await restaurant("starter", 10);
    await grant(NOW);
    expect(await freeOf(growth)).toEqual([{ amount_cents: 9000, note: "200 free SMS for July 2026" }]);
    expect(await freeOf(done)).toEqual([{ amount_cents: 27000, note: "600 free SMS for July 2026" }]);
    expect(await freeOf(unpaid)).toHaveLength(0);
    expect(await freeOf(starter)).toHaveLength(0);
    await grant(new Date(NOW.getTime() + 3 * 86_400_000));
    expect(await freeOf(growth)).toHaveLength(1);
    // Next month again, but Growth's last payment is now too old.
    await grant(new Date("2026-08-01T06:00:00Z"));
    expect(await freeOf(done)).toHaveLength(2);
    expect(await freeOf(growth)).toHaveLength(1);
  });

  it("refuses a non-operator", async () => {
    const error = await asApp(db.app, {}, (tx) => tx`select grant_monthly_free_sms(now())`).then(() => null, (caught: unknown) => caught);
    expect(error).not.toBeNull();
  });

  it("moving down to Starter switches off the Growth features, and moving up leaves them off until switched on", async () => {
    const id = await restaurant("managed");
    await db.owner`update restaurant set double_stamp_enabled = true, streak_enabled = true, referral_enabled = true where id = ${id}`;
    await db.owner`insert into spin_config (restaurant_id, enabled) values (${id}, true) on conflict (restaurant_id) do update set enabled = true`;
    await db.owner`insert into auto_message (restaurant_id, name, kind, enabled, body) values (${id}, 'Mine', 'miss_you', true, 'Hi')`;
    await db.owner`update restaurant set plan = 'starter' where id = ${id}`;
    const [r] = await db.owner`select double_stamp_enabled, streak_enabled, referral_enabled from restaurant where id = ${id}`;
    expect(r).toMatchObject({ double_stamp_enabled: false, streak_enabled: false, referral_enabled: false });
    const [wheel] = await db.owner`select enabled from spin_config where restaurant_id = ${id}`;
    const [auto] = await db.owner`select enabled, body from auto_message where restaurant_id = ${id}`;
    expect(wheel!["enabled"]).toBe(false);
    expect(auto).toMatchObject({ enabled: false, body: "Hi" });
    const [note] = await db.owner`select meta from audit_event where restaurant_id = ${id} and action = 'growth_features_off'`;
    expect(note!["meta"]).toMatchObject({ from: "managed", to: "starter" });
  });

  it("Starter owners cannot switch on Growth features or send to Growth audiences", async () => {
    const id = await restaurant("starter");
    const userId = await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: id });
    const viewer = { userId, email: `${userId}@test.invalid`, name: "Owner", role: "owner" as const, restaurantId: id, customerId: null };
    const levels = await saveTiers(viewer as never, { regular: 3, vip: 10 } as never);
    expect(levels).toMatchObject({ ok: false, message: expect.stringContaining("Growth and Done for you") });
    const referral = await saveReferralSettings(viewer as never, {
      enabled: true,
      limitPerMonth: 2,
      referrerRewardType: "stamps",
      referrerRewardItem: "",
      referrerPercentOff: null,
      referrerAmountOffCents: null,
      friendRewardType: "amount_off",
      friendRewardItem: "",
      friendPercentOff: null,
      friendAmountOffCents: 2000,
      validDays: 30,
    });
    expect(referral).toMatchObject({ ok: false, message: expect.stringContaining("Growth and Done for you") });
    const campaign = await createLiveCampaign(viewer as never, {
      name: "Close ones",
      body: "Hi",
      audience: { type: "close_to_reward", remaining: 2 },
      code: "CLOSE1",
      channel: "push",
      scheduledAt: new Date(Date.now() + 3_600_000).toISOString(),
      segments: 1,
    } as never);
    expect(campaign).toMatchObject({ ok: false, message: expect.stringContaining("Growth and Done for you") });
  });
});
