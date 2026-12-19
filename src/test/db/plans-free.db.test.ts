// @vitest-environment node
// Plans from Free up and till phone limits (migrations 0051 and 0052): real SQL and row security,
// as app_user, through the same server functions the owner screens call.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DEFAULT_THEME } from "../../lib/live-page";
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

const code = readFileSync(join(process.cwd(), "db/migrations/0052_plans_free_and_till_phones_dev.sql"), "utf8").replace(/--.*$/gm, "");

describe("0053 no free plan (text)", () => {
  const no_free = readFileSync(join(process.cwd(), "db/migrations/0053_no_free_plan_dev.sql"), "utf8").replace(/--.*$/gm, "");
  it("starts owners on Starter, moves Free restaurants up, and keeps the function locked down", () => {
    expect(no_free).toMatch(/alter table restaurant alter column plan set default 'starter';/);
    expect(no_free).toMatch(/update restaurant set plan = 'starter', updated_at = now\(\) where plan = 'free';/);
    expect(no_free).toMatch(/values \(clean_slug, clean_name, 'draft', 'starter', clean_sub, clean_city, false\)/);
    expect(no_free).toMatch(/security definer\s+set search_path = public, pg_temp/);
    expect(no_free).toMatch(/revoke all on function create_restaurant_for_owner\(text, text, text, text, text\) from public;/);
    expect(no_free).not.toMatch(/p_plan|p_role/);
  });
});

describe("0051 and 0052 plan migrations (text)", () => {
  it("adds the free value on its own, before anything uses it", () => {
    const first = readFileSync(join(process.cwd(), "db/migrations/0051_free_plan_value_dev.sql"), "utf8").replace(/--.*$/gm, "");
    expect(first.trim()).toBe("alter type plan_tier add value if not exists 'free' before 'starter';");
  });

  it("keeps pair_till and the owner sign up function security definer, locked and revoked from public", () => {
    for (const name of ["pair_till", "create_restaurant_for_owner", "plan_downgrade_switch_off"]) {
      expect(code).toMatch(new RegExp(`function ${name}\\(`));
      expect(code).toMatch(new RegExp(`revoke all on function ${name}\\([^)]*\\) from public`));
    }
    expect(code.match(/security definer\s+set search_path = public, pg_temp/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    expect(code).toMatch(/perform set_config\('app\.is_operator', coalesce\(prior_operator, ''\), true\);\s+raise exception 'till_limit'/);
  });

  it("lets app_user read till phones and set only removed_at and last_seen_at", () => {
    expect(code).toMatch(/alter table till_device force row level security;/);
    expect(code).toMatch(/revoke all on till_device from public;/);
    expect(code).toMatch(/grant select on till_device to app_user;/);
    expect(code).toMatch(/grant update \(removed_at, last_seen_at\) on till_device to app_user;/);
    expect(code).not.toMatch(/grant (insert|delete)[^;]*till_device/);
    // Nothing here lets a caller choose a role or a plan.
    expect(code).not.toMatch(/p_plan|p_role/);
  });
});

vi.mock("../../server/db", async () => {
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { sql } = await import("drizzle-orm");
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
          await transaction.execute(sql`
            select
              set_config('app.restaurant_id', ${context.restaurantId ?? ""}, true),
              set_config('app.customer_id', ${context.customerId ?? ""}, true),
              set_config('app.is_operator', ${context.isOperator ? "true" : "false"}, true)
          `);
          const shaped = {
            execute: async (query: unknown) => ({ rows: await transaction.execute(query as never) }),
          };
          return callback(shaped as never);
        });
      } finally {
        await client.end();
      }
    },
  };
});

const savedEnv = { DATA_MODE: process.env["DATA_MODE"], DATABASE_URL: process.env["DATABASE_URL"], PIN_PEPPER: process.env["PIN_PEPPER"] };

const viewerOf = (userId: string, restaurantId: string) => ({
  userId,
  email: `${userId}@test.invalid`,
  name: "Test",
  role: "owner" as const,
  restaurantId,
  customerId: null,
  needsPhone: false,
});

describe.skipIf(!dbTestsEnabled)("plans and till phones (real database)", () => {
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
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  /** A pairing code the way createPairingCode stores it: only the hash is kept. */
  async function pairingCode(restaurantId: string) {
    const hash = createHash("sha256").update(`pair-${token()}`).digest("hex");
    await db.owner`insert into one_time_code (kind, restaurant_id, code_hash, expires_at)
      values ('till_pair', ${restaurantId}, ${hash}, now() + interval '10 minutes')`;
    return hash;
  }
  const pair = (hash: string) =>
    asApp(db.app, {}, (tx) => tx`select * from pair_till(${hash}, 'iPhone')`.then((rows) => rows[0] ?? null), {
      rollback: false,
    }).catch((error: unknown) => String(error));

  it("pairs till phones up to the plan's limit, and refuses the next without using its code", async () => {
    const { id } = await makeRestaurant(db.owner, fixtures, { status: "active", plan: "free" });
    const first = await pair(await pairingCode(id));
    expect(first).toMatchObject({ restaurant_id: id });
    const secondCode = await pairingCode(id);
    expect(await pair(secondCode)).toMatch(/till_limit/);
    const unused = await db.owner`select used_at from one_time_code where code_hash = ${secondCode}`;
    expect(unused[0]!["used_at"]).toBeNull();
    // On Starter the same code now works: 2 phones.
    await db.owner`update restaurant set plan = 'starter' where id = ${id}`;
    expect(await pair(secondCode)).toMatchObject({ restaurant_id: id });
    expect(await pair(secondCode)).toBeNull();
    const open = await db.owner`select count(*)::int as n from till_device where restaurant_id = ${id} and removed_at is null`;
    expect(open[0]!["n"]).toBe(2);
  });

  it("lets the owner see and remove a phone, and never another restaurant's", async () => {
    const { listTillDevices, removeTillDevice } = await import("../../server/live-till");
    const mine = await makeRestaurant(db.owner, fixtures, { status: "active", plan: "starter" });
    const theirs = await makeRestaurant(db.owner, fixtures, { status: "active", plan: "starter" });
    const ownerId = await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: mine.id });
    const mineDevice = (await pair(await pairingCode(mine.id))) as { device_id: string };
    const theirDevice = (await pair(await pairingCode(theirs.id))) as { device_id: string };
    const owner = viewerOf(ownerId, mine.id);

    const listed = await listTillDevices(owner as never);
    expect(listed).toMatchObject({ ok: true, limit: 2, plan: "starter" });
    if (!listed.ok) return;
    expect(listed.devices.map((device) => device.id)).toEqual([mineDevice.device_id]);
    expect(listed.devices[0]!.label).toBe("iPhone");

    expect(await removeTillDevice(owner as never, theirDevice.device_id)).toMatchObject({ ok: false });
    expect(await removeTillDevice(owner as never, mineDevice.device_id)).toEqual({ ok: true });
    expect(await removeTillDevice(owner as never, mineDevice.device_id)).toMatchObject({ ok: false });
    const rows = await db.owner`select id, removed_at is not null as removed from till_device where id in (${mineDevice.device_id}, ${theirDevice.device_id})`;
    const removed = Object.fromEntries(rows.map((row) => [row["id"], row["removed"]]));
    expect(removed[mineDevice.device_id]).toBe(true);
    expect(removed[theirDevice.device_id]).toBe(false);
  });

  it("moving down removes the phones over the new limit, used longest ago first", async () => {
    const { id } = await makeRestaurant(db.owner, fixtures, { status: "active", plan: "managed" });
    const devices: string[] = [];
    for (let i = 0; i < 3; i++) devices.push(((await pair(await pairingCode(id))) as { device_id: string }).device_id);
    await db.owner`update till_device set last_seen_at = now() - (interval '1 day' * ${3}) where id = ${devices[0]!}`;
    await db.owner`update till_device set last_seen_at = now() - (interval '1 day' * ${2}) where id = ${devices[1]!}`;
    await db.owner`update till_device set last_seen_at = now() where id = ${devices[2]!}`;
    await asApp(db.app, { operator: true }, (tx) => tx`update restaurant set plan = 'free' where id = ${id}`, { rollback: false });
    const left = await db.owner`select id from till_device where restaurant_id = ${id} and removed_at is null`;
    expect(left.map((row) => row["id"])).toEqual([devices[2]]);
  });

  it("moving to a plan without texts cancels waiting text campaigns and gives their credit back", async () => {
    const { id } = await makeRestaurant(db.owner, fixtures, { status: "active", plan: "managed" });
    const [campaign] = await db.owner`
      insert into campaign (restaurant_id, name, message_body, audience, code, status, channel, created_by, est_cost_cents, scheduled_at)
      values (${id}, 'Texts', 'Hello', '{"type":"everyone"}', ${`T${token().slice(0, 6).toUpperCase()}`}, 'scheduled', 'sms', 'test', 90, now() + interval '1 day')
      returning id`;
    const [pushOnly] = await db.owner`
      insert into campaign (restaurant_id, name, message_body, audience, code, status, channel, created_by, scheduled_at)
      values (${id}, 'Alerts', 'Hello', '{"type":"everyone"}', ${`P${token().slice(0, 6).toUpperCase()}`}, 'scheduled', 'push', 'test', now() + interval '1 day')
      returning id`;
    const campaignId = campaign!["id"] as string;
    await db.owner`insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, campaign_id, created_by)
      values (${id}, 'reserve', -90, ${`reserve:${campaignId}`}, ${campaignId}, 'test')`;
    await asApp(db.app, { operator: true }, (tx) => tx`update restaurant set plan = 'starter' where id = ${id}`, { rollback: false });
    const statuses = await db.owner`select id, status::text as status from campaign where restaurant_id = ${id}`;
    const byId = Object.fromEntries(statuses.map((row) => [row["id"], row["status"]]));
    expect(byId[campaignId]).toBe("cancelled");
    expect(byId[pushOnly!["id"] as string]).toBe("scheduled");
    const held = await db.owner`select coalesce(sum(amount_cents), 0)::int as n from credit_ledger where campaign_id = ${campaignId}`;
    expect(held[0]!["n"]).toBe(0);
  });

  it("checks each plan on save: texts from Growth, phone alerts and specials and the card design from Starter", async () => {
    const { createLiveCampaign } = await import("../../server/live-campaign-create");
    const { saveSpecial } = await import("../../server/live-specials");
    const { saveOwnerDesign } = await import("../../server/live-page");
    const free = await makeRestaurant(db.owner, fixtures, { status: "active", plan: "free" });
    const starter = await makeRestaurant(db.owner, fixtures, { status: "active", plan: "starter" });
    const freeOwner = viewerOf(await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: free.id }), free.id);
    const starterOwner = viewerOf(await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: starter.id }), starter.id);
    const offer = (channel: "sms" | "push") => ({
      name: "Offer",
      body: "Come in this week.",
      code: `C${token().slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, "2")}`,
      audience: { type: "everyone" },
      scheduledAt: new Date(Date.now() + 86_400_000).toISOString(),
      segments: 1,
      channel,
    });
    expect(await createLiveCampaign(starterOwner as never, offer("sms") as never)).toMatchObject({
      ok: false,
      message: expect.stringMatching(/Offers by text come with Growth/),
    });
    expect(await createLiveCampaign(freeOwner as never, offer("push") as never)).toMatchObject({
      ok: false,
      message: expect.stringMatching(/phone alerts come with Starter/),
    });
    const special = { title: "Two for one", reward: "Second coffee free", kind: "public" as const, startsAt: "", endsAt: "", percentOff: null, amountOffCents: null, active: true };
    expect(await saveSpecial(freeOwner as never, null, special)).toMatchObject({ ok: false, message: expect.stringMatching(/Specials come with Starter/) });
    expect(await saveSpecial(starterOwner as never, null, special)).toMatchObject({ ok: true });
    expect(await saveOwnerDesign(freeOwner as never, { ...DEFAULT_THEME, accent: "#aa3300" })).toMatchObject({
      ok: false,
      message: expect.stringMatching(/Your own card design and logo come with Starter/),
    });
  });
});
