// @vitest-environment node
// reTable's console, part two (migration 0050): the overview and health numbers, one restaurant's
// activity, working inside a restaurant's account, and campaigns made during that work waiting
// for the owner. Real SQL and row security, as app_user.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  appUrl,
  asApp,
  cleanup,
  connect,
  dbTestsEnabled,
  makeAppUser,
  makeGuest,
  makeMembership,
  makeRestaurant,
  newFixtures,
  token,
  type DbConnections,
  type Fixtures,
} from "../db-fixture";

const code = readFileSync(join(process.cwd(), "db/migrations/0050_operator_console_dev.sql"), "utf8").replace(/--.*$/gm, "");

describe("0050_operator_console_dev migration (text)", () => {
  const functions = [
    "start_support",
    "end_support",
    "my_support_session",
    "operator_platform_overview",
    "operator_restaurant_health",
    "operator_restaurant_activity",
    "campaign_made_by_support",
    "operator_list_pending_campaigns",
    "operator_decide_campaign",
  ];

  it("keeps every function security definer with a locked search path, revoked from public", () => {
    for (const name of functions) {
      expect(code).toMatch(new RegExp(`function ${name}\\(`));
      expect(code).toMatch(new RegExp(`revoke all on function ${name}\\([^)]*\\) from public`));
    }
    const definers = code.match(/security definer\s+set search_path = public, pg_temp/g)?.length ?? 0;
    expect(definers).toBe(functions.length);
  });

  it("checks the operator in every console read and in start_support, and puts the setting back", () => {
    for (const name of ["start_support", "operator_platform_overview", "operator_restaurant_health", "operator_restaurant_activity", "operator_decide_campaign", "operator_list_pending_campaigns"]) {
      const body = code.slice(code.indexOf(`function ${name}(`));
      const end = body.indexOf("$$;", body.indexOf("$$") + 2);
      const fn = body.slice(0, end);
      expect(fn, name).toMatch(/perform assert_operator\(p_operator_id\)/);
      expect(fn, name).toMatch(/set_config\('app\.is_operator', coalesce\(prior_operator, ''\), true\)/);
    }
  });

  it("only ever changes the operator's own row, and end_support only undoes a support switch", () => {
    expect(code).toMatch(/update app_user set role = 'manager', restaurant_id = p_restaurant, updated_at = now\(\)\s+where user_id = p_operator_id;/);
    expect(code).toMatch(/where user_id = p_user_id and role = 'manager' and restaurant_id = open_session\.restaurant_id;/);
    // Nothing here sets a plan, a status or another login's role.
    expect(code).not.toMatch(/update restaurant set/);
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

const savedEnv = { DATA_MODE: process.env["DATA_MODE"], DATABASE_URL: process.env["DATABASE_URL"] };
const NOW = new Date("2026-06-15T10:00:00Z");
const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY).toISOString();

type Role = "owner" | "manager" | "operator" | "guest";
const viewerOf = (userId: string, role: Role, restaurantId: string | null, extra: object = {}) => ({
  userId,
  email: `${userId}@test.invalid`,
  name: "Test",
  role,
  restaurantId,
  customerId: null,
  needsPhone: false,
  ...extra,
});

describe.skipIf(!dbTestsEnabled)("reTable's console (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();

  beforeAll(() => {
    db = connect();
    process.env["DATA_MODE"] = "live";
    process.env["DATABASE_URL"] = appUrl;
  });
  afterAll(async () => {
    await db.owner`delete from support_session where restaurant_id = any(${fixtures.restaurants})`;
    await cleanup(db.owner, fixtures);
    await db.close();
    process.env["DATA_MODE"] = savedEnv.DATA_MODE;
    process.env["DATABASE_URL"] = savedEnv.DATABASE_URL;
  });

  const stamp = (restaurantId: string, membershipId: string, at: string, reason = "visit", status = "valid") =>
    db.owner`insert into stamp_event (restaurant_id, membership_id, idempotency_key, created_at, reason, status)
      values (${restaurantId}, ${membershipId}, ${`k-${crypto.randomUUID()}`}, ${at}, ${reason}, ${status})`;

  async function restaurantWithGuest(plan = "managed") {
    const r = await makeRestaurant(db.owner, fixtures, { status: "active" });
    await db.owner`update restaurant set plan = ${plan}::plan_tier, created_at = ${daysAgo(90)} where id = ${r.id}`;
    const ownerId = await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: r.id });
    const guest = await makeGuest(db.owner, fixtures);
    const membershipId = await makeMembership(db.owner, r.id, guest.id);
    return { restaurantId: r.id, ownerId, membershipId };
  }

  it("refuses every console read and start_support for anyone who is not an operator", async () => {
    const { loadPlatformOverview, loadRestaurantHealth, loadRestaurantActivity, startSupport } = await import("../../server/live-ops-console");
    const { restaurantId, ownerId } = await restaurantWithGuest();
    const owner = viewerOf(ownerId, "owner", restaurantId);
    expect((await loadPlatformOverview(owner, NOW)).ok).toBe(false);
    expect((await loadRestaurantHealth(owner, NOW)).ok).toBe(false);
    expect((await loadRestaurantActivity(owner, restaurantId, NOW)).ok).toBe(false);
    expect((await startSupport(owner, restaurantId, "Help with the card")).ok).toBe(false);
    // Calling the database function directly with an owner's id is refused too.
    const error = await asApp(db.app, { restaurantId }, (tx) =>
      tx`select start_support(${ownerId}, ${restaurantId}::uuid, 'sneaky')`.then(() => "ran", (e: unknown) => String(e)),
    );
    expect(error).toMatch(/not_operator/);
    const row = await db.owner`select role, restaurant_id from app_user where user_id = ${ownerId}`;
    expect(row[0]).toMatchObject({ role: "owner", restaurant_id: restaurantId });
  });

  it("counts only real visits, compares with the 30 days before and flags a drop", async () => {
    const { loadRestaurantHealth } = await import("../../server/live-ops-console");
    const operatorId = await makeAppUser(db.owner, fixtures, { role: "operator" });
    const { restaurantId, membershipId } = await restaurantWithGuest();
    for (let i = 0; i < 12; i++) await stamp(restaurantId, membershipId, daysAgo(35 + i));
    for (let i = 0; i < 3; i++) await stamp(restaurantId, membershipId, daysAgo(2 + i));
    // Bonus stamps and undone stamps are not visits.
    await stamp(restaurantId, membershipId, daysAgo(1), "welcome");
    await stamp(restaurantId, membershipId, daysAgo(1), "visit", "undone");

    const health = await loadRestaurantHealth(viewerOf(operatorId, "operator", null), NOW);
    expect(health.ok).toBe(true);
    if (!health.ok) return;
    const row = health.rows.find((item) => item.id === restaurantId)!;
    expect(row).toMatchObject({ plan: "managed", visits30: 3, visitsPrev30: 12, guests: 1 });
    expect(row.flags.map((flag) => flag.key)).toContain("visits_down");
    expect(row.flags.map((flag) => flag.key)).toContain("no_marketing");
    // Restaurants that need help most come first.
    const scores = health.rows.map((item) => item.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it("gives one restaurant's weekly visits, offers with outcomes and a plain activity log", async () => {
    const { loadRestaurantActivity } = await import("../../server/live-ops-console");
    const operatorId = await makeAppUser(db.owner, fixtures, { role: "operator" });
    const { restaurantId, membershipId, ownerId } = await restaurantWithGuest();
    await stamp(restaurantId, membershipId, daysAgo(10));
    await stamp(restaurantId, membershipId, daysAgo(11), "welcome");
    await db.owner`insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
      values ('owner', ${ownerId}, ${restaurantId}, 'design_changed', 'restaurant', ${restaurantId}, '{}'::jsonb)`;

    const activity = await loadRestaurantActivity(viewerOf(operatorId, "operator", null), restaurantId, NOW);
    expect(activity.ok).toBe(true);
    if (!activity.ok) return;
    expect(activity.weeklyVisits).toHaveLength(12);
    expect(activity.weeklyVisits.reduce((sum, week) => sum + week.visits, 0)).toBe(1);
    expect(activity.activity.some((entry) => entry.action === "design_changed" && entry.actorType === "owner")).toBe(true);
    expect(JSON.stringify(activity)).not.toMatch(/\+27/);
  });

  it("works inside a restaurant as its manager, logs it for the owner, then goes back to operator", async () => {
    const { startSupport, currentSupport, endSupport } = await import("../../server/live-ops-console");
    const operatorId = await makeAppUser(db.owner, fixtures, { role: "operator" });
    const { restaurantId } = await restaurantWithGuest();
    const operator = viewerOf(operatorId, "operator", null);

    expect(await startSupport(operator, restaurantId, "ab")).toMatchObject({ ok: false });
    expect(await startSupport(operator, restaurantId, "Design a custom card")).toEqual({ ok: true });
    const during = await db.owner`select role, restaurant_id from app_user where user_id = ${operatorId}`;
    expect(during[0]).toMatchObject({ role: "manager", restaurant_id: restaurantId });
    const open = await currentSupport(operatorId);
    expect(open).toMatchObject({ restaurantId });

    expect(await endSupport(operatorId)).toBe(true);
    const after = await db.owner`select role, restaurant_id from app_user where user_id = ${operatorId}`;
    expect(after[0]).toMatchObject({ role: "operator", restaurant_id: null });
    expect(await endSupport(operatorId)).toBe(false);

    const log = await db.owner`select action, meta->>'reason' as reason from audit_event
      where restaurant_id = ${restaurantId} and action like 'support_%' order by created_at, action desc`;
    expect(log.map((row) => row["action"])).toEqual(["support_started", "support_ended"]);
    expect(log[0]!["reason"]).toBe("Design a custom card");
  });

  it("ends a session that ran out of time on the next request", async () => {
    const { startSupport, currentSupport } = await import("../../server/live-ops-console");
    const operatorId = await makeAppUser(db.owner, fixtures, { role: "operator" });
    const { restaurantId } = await restaurantWithGuest();
    await startSupport(viewerOf(operatorId, "operator", null), restaurantId, "Set up offers");
    const later = Date.now() + 5 * 60 * 60 * 1000;
    expect(await currentSupport(operatorId, later)).toBe("ended");
    const row = await db.owner`select role, restaurant_id from app_user where user_id = ${operatorId}`;
    expect(row[0]).toMatchObject({ role: "operator", restaurant_id: null });
    const ended = await db.owner`select meta->>'timed_out' as timed_out from audit_event
      where restaurant_id = ${restaurantId} and action = 'support_ended'`;
    expect(ended).toHaveLength(1);
  });

  it("never lets a real manager become an operator through end_support", async () => {
    const { endSupport } = await import("../../server/live-ops-console");
    const { restaurantId } = await restaurantWithGuest();
    const managerId = await makeAppUser(db.owner, fixtures, { role: "manager", restaurantId });
    expect(await endSupport(managerId)).toBe(false);
    const row = await db.owner`select role, restaurant_id from app_user where user_id = ${managerId}`;
    expect(row[0]).toMatchObject({ role: "manager", restaurant_id: restaurantId });
  });

  it("holds a campaign made during support for the owner, who alone can approve it", async () => {
    const { startSupport, endSupport } = await import("../../server/live-ops-console");
    const { createLiveCampaign } = await import("../../server/live-campaign-create");
    const { approveCampaign } = await import("../../server/live-actions");
    const { decideCampaign } = await import("../../server/live-ops");
    const operatorId = await makeAppUser(db.owner, fixtures, { role: "operator" });
    const { restaurantId, ownerId, membershipId } = await restaurantWithGuest();
    await db.owner`update membership set marketing_sms = 'opted_in' where id = ${membershipId}`;
    await db.owner`insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, created_by)
      values (${restaurantId}, 'topup', 10000, ${`fx-${token()}`}, 'test')`;

    await startSupport(viewerOf(operatorId, "operator", null), restaurantId, "Set up the first offer");
    const support = viewerOf(operatorId, "manager", restaurantId, { support: { restaurantName: "Test", endsAt: new Date(Date.now() + 3600_000).toISOString() } });
    const created = await createLiveCampaign(support, {
      name: "Made by reTable",
      body: "Come in this week for a treat.",
      code: `S${token().slice(0, 8).toUpperCase().replace(/[^A-Z0-9]/g, "2")}`,
      audience: { type: "everyone" },
      scheduledAt: new Date(Date.now() + 86_400_000).toISOString(),
      segments: 1,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const status = async () =>
      (await db.owner`select status::text as status from campaign where id = ${created.campaignId}`)[0]!["status"];
    expect(await status()).toBe("pending_approval");

    // reTable's team cannot approve its own work, inside the account or from the console.
    expect(await approveCampaign(support, created.campaignId)).toMatchObject({ ok: false });
    await endSupport(operatorId);
    const fromConsole = await decideCampaign(viewerOf(operatorId, "operator", null), created.campaignId, "approve", "");
    expect(fromConsole).toMatchObject({ ok: false, message: expect.stringMatching(/only the owner/i) });
    expect(await status()).toBe("pending_approval");

    // The owner approves and it is scheduled to send.
    expect(await approveCampaign(viewerOf(ownerId, "owner", restaurantId), created.campaignId)).toEqual({ ok: true });
    expect(await status()).toBe("scheduled");
  });

  it("gives back the held credit when the console rejects a waiting campaign", async () => {
    const { decideCampaign } = await import("../../server/live-ops");
    const operatorId = await makeAppUser(db.owner, fixtures, { role: "operator" });
    const { restaurantId } = await restaurantWithGuest();
    const [campaign] = await db.owner`
      insert into campaign (restaurant_id, name, message_body, audience, code, status, requires_approval, created_by, est_cost_cents)
      values (${restaurantId}, 'Waiting', 'Hello', '{"type":"everyone"}', ${`W${token().slice(0, 6).toUpperCase()}`}, 'pending_approval', true, 'someone', 90)
      returning id`;
    const id = campaign!["id"] as string;
    await db.owner`insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, campaign_id, created_by)
      values (${restaurantId}, 'reserve', -90, ${`reserve:${id}`}, ${id}, 'test')`;
    expect(await decideCampaign(viewerOf(operatorId, "operator", null), id, "reject", "Not this week")).toMatchObject({ ok: true });
    const ledger = await db.owner`select coalesce(sum(amount_cents), 0)::int as n from credit_ledger where campaign_id = ${id}`;
    expect(ledger[0]!["n"]).toBe(0);
  });
  it("adds up the platform overview from real rows, and a plan price for each paying restaurant", async () => {
    const { loadPlatformOverview, PLAN_MONTHLY_CENTS } = await import("../../server/live-ops-console");
    const operatorId = await makeAppUser(db.owner, fixtures, { role: "operator" });
    const { restaurantId, membershipId } = await restaurantWithGuest("partner");
    await stamp(restaurantId, membershipId, daysAgo(3));
    const overview = await loadPlatformOverview(viewerOf(operatorId, "operator", null), NOW);
    expect(overview.ok).toBe(true);
    if (!overview.ok) return;
    expect(overview.visits30).toBeGreaterThanOrEqual(1);
    expect(overview.payingByPlan["partner"]).toBeGreaterThanOrEqual(1);
    expect(overview.planIncomeCents).toBeGreaterThanOrEqual(PLAN_MONTHLY_CENTS["partner"]!);
    expect(PLAN_MONTHLY_CENTS["starter"]).toBe(39_900);
    expect(PLAN_MONTHLY_CENTS["managed"]).toBe(74_900);
  });

  it("knows a support login when it signs in, and turns it back into an operator once time is up", async () => {
    const { ensureViewer } = await import("../../server/auth-viewer");
    const { startSupport } = await import("../../server/live-ops-console");
    const operatorId = await makeAppUser(db.owner, fixtures, { role: "operator" });
    const { restaurantId } = await restaurantWithGuest();
    await startSupport(viewerOf(operatorId, "operator", null), restaurantId, "Fix the menu");
    const email = `${operatorId}@test.invalid`;
    const during = await ensureViewer({ id: operatorId, email, name: "Ops" }, email);
    expect(during).toMatchObject({ role: "manager", restaurantId });
    expect(during.support?.endsAt).toBeTruthy();
    await db.owner`update support_session set ends_at = now() - interval '1 minute' where operator_user_id = ${operatorId} and ended_at is null`;
    const after = await ensureViewer({ id: operatorId, email, name: "Ops" }, email);
    expect(after).toMatchObject({ role: "operator", restaurantId: null });
    expect(after.support).toBeUndefined();
  });
});
