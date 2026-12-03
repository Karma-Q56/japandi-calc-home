// @vitest-environment node
// Real database tests for guests' message choices (migration 0043): each guest says which kinds of
// messages they want on which channel, per restaurant. Everything is on until they switch it off.
// Runs on GitHub for every push. Skips on a laptop unless both database addresses are set.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Viewer } from "../../server/auth-viewer";
import {
  loadMyMessageSettings,
  saveMyChannel,
  saveMyMessageChoice,
} from "../../server/live-message-choices";
import {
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

// The app's withContext uses the Neon WebSocket driver, which CI Postgres does not serve. This runs
// the same steps over the app_user role with the standard Postgres driver (same as sending-finish).
vi.mock("../../server/db", async () => {
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { sql } = await import("drizzle-orm");
  const pg = (await import("postgres")).default;
  return {
    withContext: async (
      context: { databaseUrl: string; restaurantId?: string | null; customerId?: string | null; isOperator?: boolean },
      callback: (transaction: unknown) => Promise<unknown>,
    ) => {
      const client = pg(context.databaseUrl, { max: 1, prepare: false });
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

describe.skipIf(!dbTestsEnabled)("message choices (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();
  let restaurant: string;
  let restaurantSlug: string;
  let guestA: { id: string; userId: string };
  let guestB: { id: string; userId: string };
  let memberA: string;
  let memberB: string;

  beforeAll(async () => {
    db = connect();
    ({ id: restaurant, slug: restaurantSlug } = await makeRestaurant(db.owner, fixtures, { status: "active" }));
    guestA = await makeGuest(db.owner, fixtures);
    guestB = await makeGuest(db.owner, fixtures);
    memberA = await makeMembership(db.owner, restaurant, guestA.id);
    memberB = await makeMembership(db.owner, restaurant, guestB.id);
    await db.owner`
      update membership set marketing_sms = 'opted_in', marketing_push = 'opted_in'
      where id in (${memberA}, ${memberB})
    `;
  });
  const savedEnv = process.env["DATABASE_URL"];
  afterAll(async () => {
    process.env["DATABASE_URL"] = savedEnv;
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  const audienceSms = async (topic?: string) => {
    const audience = topic ? { type: "everyone", topic } : { type: "everyone" };
    const rows = await db.owner`
      select membership_id from campaign_audience_ids(${restaurant}::uuid, ${db.owner.json(audience)}, now(), 'sms')
    `;
    return rows.map((row) => row["membership_id"] as string).sort();
  };

  it("lets a guest save and read only their own choices", async () => {
    await asApp(db.app, { customerId: guestA.id }, async (tx) => {
      await tx`
        insert into message_choice (membership_id, topic, channel, allowed)
        values (${memberA}, 'specials', 'sms', false)
      `;
      const mine = await tx`select topic::text as topic, channel from message_choice`;
      expect(mine).toEqual([{ topic: "specials", channel: "sms" }]);
      await expect(
        tx`insert into message_choice (membership_id, topic, channel, allowed) values (${memberB}, 'news', 'sms', false)`,
      ).rejects.toThrow(/row-level security/);
    });
  });

  it("hides a guest's choices from the restaurant and other guests", async () => {
    await db.owner`
      insert into message_choice (membership_id, topic, channel, allowed)
      values (${memberA}, 'news', 'push', false)
      on conflict do nothing
    `;
    const asRestaurant = await asApp(db.app, { restaurantId: restaurant }, (tx) => tx`select * from message_choice`);
    expect(asRestaurant).toHaveLength(0);
    const asOtherGuest = await asApp(db.app, { customerId: guestB.id }, (tx) => tx`select * from message_choice`);
    expect(asOtherGuest).toHaveLength(0);
    await db.owner`delete from message_choice where membership_id = ${memberA}`;
  });

  it("skips a guest who switched off that kind of message on that channel, and only that", async () => {
    await db.owner`
      insert into message_choice (membership_id, topic, channel, allowed)
      values (${memberA}, 'specials', 'sms', false), (${memberA}, 'challenges', 'push', false)
    `;
    expect(await audienceSms("specials")).toEqual([memberB]);
    expect(await audienceSms("challenges")).toEqual([memberA, memberB].sort());
    expect(await audienceSms("news")).toEqual([memberA, memberB].sort());
    const push = await db.owner`
      select membership_id from campaign_audience_ids(${restaurant}::uuid, ${db.owner.json({ type: "everyone", topic: "challenges" })}, now(), 'push')
    `;
    // Neither guest has a device, so push reaches nobody either way.
    expect(push).toHaveLength(0);
    await db.owner`delete from message_choice where membership_id = ${memberA}`;
  });

  it("treats a campaign without a kind as promotions", async () => {
    await db.owner`
      insert into message_choice (membership_id, topic, channel, allowed) values (${memberB}, 'promotions', 'sms', false)
    `;
    expect(await audienceSms()).toEqual([memberA]);
    expect(await audienceSms("promotions")).toEqual([memberA]);
    expect(await audienceSms("rewards")).toEqual([memberA, memberB].sort());
    await db.owner`delete from message_choice where membership_id = ${memberB}`;
  });

  it("refuses a campaign with an unknown kind", async () => {
    await expect(db.owner`
      insert into campaign (restaurant_id, name, message_body, audience, code, created_by)
      values (${restaurant}, 'Bad kind', 'Hello', ${db.owner.json({ type: "everyone", topic: "spam" })}, 'BADKIND1', 'test')
    `).rejects.toThrow(/campaign_topic_valid/);
  });

  it("lets a guest switch SMS off and on for their own card, with a consent record each time", async () => {
    await asApp(db.app, { customerId: guestA.id }, async (tx) => {
      const [off] = await tx`select set_my_marketing(${memberA}::uuid, 'marketing_sms', false, 'v2', 'Texts from Test.') as status`;
      expect(off!["status"]).toBe("opted_out");
      const [on] = await tx`select set_my_marketing(${memberA}::uuid, 'marketing_push', true, 'v2', 'Alerts from Test.') as status`;
      expect(on!["status"]).toBe("opted_in");
    }, { rollback: false });
    const [row] = await db.owner`select marketing_sms::text as sms, marketing_push::text as push from membership where id = ${memberA}`;
    expect(row).toEqual({ sms: "opted_out", push: "opted_in" });
    const events = await db.owner`
      select purpose::text as purpose, action::text as action, source from consent_event
      where membership_id = ${memberA} order by created_at
    `;
    expect(events).toEqual([
      { purpose: "marketing_sms", action: "withdrawn", source: "card_settings" },
      { purpose: "marketing_push", action: "granted", source: "card_settings" },
    ]);
    expect(await audienceSms("news")).toEqual([memberB]);
  });

  it("refuses to change another guest's card or an unknown purpose", async () => {
    await asApp(db.app, { customerId: guestA.id }, async (tx) => {
      await expect(
        tx`select set_my_marketing(${memberB}::uuid, 'marketing_sms', false, 'v2', 'Texts.')`,
      ).rejects.toThrow(/not_allowed/);
    });
    await asApp(db.app, { customerId: guestA.id }, async (tx) => {
      await expect(
        tx`select set_my_marketing(${memberA}::uuid, 'loyalty', false, 'v2', 'Texts.')`,
      ).rejects.toThrow(/invalid_purpose/);
    });
    await asApp(db.app, { restaurantId: restaurant }, async (tx) => {
      await expect(
        tx`select set_my_marketing(${memberB}::uuid, 'marketing_sms', false, 'v2', 'Texts.')`,
      ).rejects.toThrow(/not_allowed/);
    });
  });

  it("does not let the app login call the helper directly", async () => {
    await asApp(db.app, { customerId: guestA.id }, async (tx) => {
      await expect(
        tx`select message_allowed(${memberA}::uuid, 'news', 'sms')`,
      ).rejects.toThrow(/permission denied/);
    });
  });

  it("saves choices and switches through the live server code, for the signed-in guest only", async () => {
    process.env["DATABASE_URL"] = process.env["DATABASE_URL_TEST"];
    const viewer = (customerId: string): Viewer =>
      ({ userId: "u", role: "guest", customerId, restaurantId: null, name: "Guest" }) as unknown as Viewer;

    const before = await loadMyMessageSettings(viewer(guestB.id), restaurantSlug);
    expect(before).toMatchObject({ membershipId: memberB, sms: true, push: true, choices: {} });

    const saved = await saveMyMessageChoice(viewer(guestB.id), {
      slug: restaurantSlug,
      topic: "specials",
      channel: "email",
      allowed: false,
    });
    expect(saved.ok && saved.settings.choices).toEqual({ specials: { email: false } });

    const back = await saveMyMessageChoice(viewer(guestB.id), {
      slug: restaurantSlug,
      topic: "specials",
      channel: "email",
      allowed: true,
    });
    expect(back.ok && back.settings.choices).toEqual({});

    const off = await saveMyChannel(viewer(guestB.id), { slug: restaurantSlug, channel: "sms", on: false });
    expect(off.ok && off.settings.sms).toBe(false);

    // A guest who has not joined this place reaches nothing.
    const stranger = await makeGuest(db.owner, fixtures);
    expect(await loadMyMessageSettings(viewer(stranger.id), restaurantSlug)).toBeNull();
    const refused = await saveMyChannel(viewer(stranger.id), { slug: restaurantSlug, channel: "sms", on: true });
    expect(refused.ok).toBe(false);
    const [row] = await db.owner`select marketing_sms::text as sms from membership where id = ${memberB}`;
    expect(row!["sms"]).toBe("opted_out");
  });
});
