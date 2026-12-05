// @vitest-environment node
// Real-database checks that each live number measures what its label says (5 Dec audit):
// visits are real visits (not bonus stamps), and offer results count real returns and codes.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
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
import type { Viewer } from "@/server/auth-viewer";

vi.mock("@/server/db", async () => {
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

const originalUrl = process.env["DATABASE_URL"];
const SENT = "2026-11-02T10:00:00+02:00";

describe.skipIf(!dbTestsEnabled)("live numbers measure what they say (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();
  let insights: typeof import("@/server/live-insights");
  let dashboard: typeof import("@/server/live-dashboard");
  let restaurantId: string;
  let viewer: Viewer;
  const m: Record<string, string> = {};

  const stamp = (membership: string, at: string, reason = "visit", status = "valid") =>
    db.owner`insert into stamp_event (restaurant_id, membership_id, idempotency_key, created_at, reason, status)
      values (${restaurantId}, ${membership}, ${`k-${crypto.randomUUID()}`}, ${at}, ${reason}, ${status})`;

  async function campaign(name: string, code: string, sentAt: string, members: string[], audience: object = { type: "everyone" }) {
    const [row] = await db.owner`
      insert into campaign (restaurant_id, name, message_body, audience, code, created_by, status, sent_at, actual_cost_cents, channel)
      values (${restaurantId}, ${name}, 'Hi', ${JSON.stringify(audience)}::text::jsonb, ${code}, 'test', 'sent', ${sentAt}, ${members.length * 45}, 'sms')
      returning id`;
    for (const membership of members) {
      await db.owner`insert into message (campaign_id, restaurant_id, membership_id, channel, status, sent_at)
        values (${row!["id"] as string}, ${restaurantId}, ${membership}, 'sms', 'delivered', ${sentAt})`;
    }
    return row!["id"] as string;
  }

  beforeAll(async () => {
    process.env["DATABASE_URL"] = process.env["DATABASE_URL_TEST"];
    insights = await import("@/server/live-insights");
    dashboard = await import("@/server/live-dashboard");
    db = connect();
    restaurantId = (await makeRestaurant(db.owner, fixtures, { status: "active" })).id;
    for (const key of ["back", "bonusOnly", "late", "codeOnly", "auto"]) {
      const guest = await makeGuest(db.owner, fixtures);
      m[key] = await makeMembership(db.owner, restaurantId, guest.id);
    }
    viewer = { userId: "t-owner", email: "o@example.test", name: "Owner", role: "owner", restaurantId, customerId: null, needsPhone: false };

    const offer = await campaign("Burger Tuesday", "BURGER1", SENT, [m["back"]!, m["bonusOnly"]!, m["late"]!, m["codeOnly"]!]);
    await stamp(m["back"]!, "2026-11-04T12:00:00+02:00"); // real visit 2 days later
    await stamp(m["bonusOnly"]!, "2026-11-04T12:00:00+02:00", "bonus"); // a bonus stamp is not a visit
    await stamp(m["late"]!, "2026-11-12T12:00:00+02:00"); // 10 days later: too late
    await stamp(m["back"]!, "2026-11-01T12:00:00+02:00"); // before the message: does not count
    await stamp(m["codeOnly"]!, "2026-11-03T12:00:00+02:00", "visit", "undone"); // undone visit does not count
    await db.owner`insert into redemption (restaurant_id, campaign_id, membership_id, kind, code, redeemed_at)
      values (${restaurantId}, ${offer}, ${m["codeOnly"]!}, 'campaign', 'BURGER1', '2026-11-03T12:00:00+02:00')`;
    // One automatic message sent on two days counts as one row.
    const autoId = crypto.randomUUID();
    await campaign("We miss you (automatic)", "AAAAAA261103", "2026-11-03T10:00:00+02:00", [m["auto"]!], { type: "auto_miss_you", auto_id: autoId });
    await campaign("We miss you (automatic)", "AAAAAA261104", "2026-11-04T10:00:00+02:00", [m["late"]!], { type: "auto_miss_you", auto_id: autoId });
    await stamp(m["auto"]!, "2026-11-05T12:00:00+02:00");
  });

  afterAll(async () => {
    process.env["DATABASE_URL"] = originalUrl;
    if (db) {
      await cleanup(db.owner, fixtures);
      await db.close();
    }
  });

  it("Insights visits count real visits only, not bonus or undone stamps", async () => {
    const result = await insights.loadInsights(viewer, "2026-11-01", "2026-11-14");
    if (!result.ok) throw new Error(result.message);
    expect(result.performance.visits).toBe(4); // back x2, late, auto
    expect(result.performance.uniqueGuests).toBe(3);
  });

  it("offer results: came back within 7 days with a real visit, and codes used at the till", async () => {
    const result = await insights.loadInsights(viewer, "2026-11-01", "2026-11-14");
    if (!result.ok) throw new Error(result.message);
    const burger = result.offers.campaigns.find((row) => row.name === "Burger Tuesday")!;
    expect(burger).toMatchObject({ reached: 4, cameBack: 1, codeUsed: 1, cameBackPercent: 25, costCents: 180, costPerReturnCents: 180, automatic: false, sends: 1 });
    expect(burger.campaignId).not.toBeNull();
    const auto = result.offers.campaigns.find((row) => row.automatic)!;
    expect(auto).toMatchObject({ sends: 2, reached: 2, cameBack: 1, campaignId: null });
    expect(result.offers.campaigns).toHaveLength(2);
  });

  it("the campaign results page shows the same outcome", async () => {
    const [row] = await db.owner`select id from campaign where code = 'BURGER1' and restaurant_id = ${restaurantId}`;
    const results = await dashboard.loadCampaignResults(viewer, row!["id"] as string);
    expect(results).toMatchObject({ cameBack: 1, codeUsed: 1 });
  });

  it("the campaign list shows the guests it reached once sent, and the profile counts real visits", async () => {
    const list = await dashboard.loadCampaignList(viewer);
    expect(list?.campaigns.find((row) => row.code === "BURGER1")?.recipients).toBe(4);
    await db.owner`update membership set stamps_total = 3 where id = ${m["bonusOnly"]!}`;
    const [guest] = await db.owner`select customer_id from membership where id = ${m["bonusOnly"]!}`;
    const profile = await dashboard.loadCustomerProfile(viewer, guest!["customer_id"] as string);
    expect(profile?.visitsTotal).toBe(0);
  });
});
