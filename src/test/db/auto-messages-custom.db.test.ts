// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  asApp,
  cleanup,
  connect,
  dbTestsEnabled,
  makeAppUser,
  makeGuest,
  makeMembership,
  makeRestaurant,
  newFixtures,
  type DbConnections,
  type Fixtures,
} from "../db-fixture";

const code = readFileSync(join(process.cwd(), "db/migrations/0049_auto_messages_custom_dev.sql"), "utf8").replace(/--.*$/gm, "");

describe("0049_auto_messages_custom_dev migration (text)", () => {
  it("keeps every function security definer with a locked search path and revoked from public", () => {
    for (const name of ["save_auto_message", "delete_auto_message", "campaign_audience_ids", "run_auto_messages"]) {
      expect(code).toMatch(new RegExp(`function ${name}\\(`));
      expect(code).toMatch(new RegExp(`revoke all on function ${name}\\([^)]*\\) from public`));
    }
    expect(code.match(/security definer set search_path = public, pg_temp/g)?.length).toBe(4);
    expect(code).not.toMatch(/grant execute on function campaign_audience_ids/);
  });

  it("checks the caller's restaurant in save and delete", () => {
    expect(code.match(/caller_restaurant is distinct from p_restaurant/g)?.length).toBe(2);
  });
});

const NOW = new Date("2026-06-15T06:00:00Z");
const DAY_MS = 86_400_000;

describe.skipIf(!dbTestsEnabled)("custom automatic messages (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();

  beforeAll(() => {
    db = connect();
  });
  afterAll(async () => {
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  async function restaurantOn(plan: "starter" | "managed" | "partner") {
    const r = await makeRestaurant(db.owner, fixtures, { status: "active" });
    await db.owner`update restaurant set plan = ${plan}::plan_tier where id = ${r.id}`;
    const ownerId = await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: r.id });
    return { restaurantId: r.id, ownerId };
  }

  const save = (
    who: { restaurantId: string; ownerId: string },
    values: { id?: string | null; name?: string; kind?: string; enabled?: boolean; channel?: string; days?: number },
  ) =>
    asApp(db.app, { restaurantId: who.restaurantId }, (tx) =>
      tx`select save_auto_message(${who.restaurantId}::uuid, ${who.ownerId}, ${values.id ?? null}::uuid,
        ${values.name ?? "Mine"}, ${values.kind ?? "miss_you"}, ${values.enabled ?? true}, ${values.channel ?? "push"},
        'Hi {first_name}', ${values.days ?? 30}::integer, 1, 1)::text as id`,
      { rollback: false },
    ).then((rows) => rows[0]!["id"] as string);

  const refusal = (promise: Promise<unknown>) =>
    promise.then(() => "saved", (error: unknown) => String((error as { message?: string }).message ?? error));

  const runAuto = (at: Date) =>
    asApp(db.app, { operator: true }, (tx) => tx`select run_auto_messages(${at}::timestamptz) as n`, { rollback: false });

  const campaignsOf = (restaurantId: string) =>
    db.owner`select name, code, audience from campaign where restaurant_id = ${restaurantId} order by name`;

  async function pushGuest(restaurantId: string, values: { lastVisitDaysAgo?: number; joinedDaysAgo?: number } = {}) {
    const customer = await makeGuest(db.owner, fixtures);
    const membershipId = await makeMembership(db.owner, restaurantId, customer.id);
    await db.owner`update membership set marketing_push = 'opted_in',
      joined_at = ${new Date(NOW.getTime() - (values.joinedDaysAgo ?? 200) * DAY_MS)},
      last_visit_at = ${values.lastVisitDaysAgo === undefined ? null : new Date(NOW.getTime() - values.lastVisitDaysAgo * DAY_MS)}
      where id = ${membershipId}`;
    await db.owner`insert into push_subscription (customer_id, endpoint, p256dh, auth)
      values (${customer.id}, ${`https://push.example/${customer.id}`}, 'p', 'a')`;
    return membershipId;
  }

  it("Growth runs 3 at once, Done for you 10, Starter none; off ones can always be saved", async () => {
    const growth = await restaurantOn("managed");
    for (let i = 0; i < 3; i++) await save(growth, { name: `On ${i}` });
    expect(await refusal(save(growth, { name: "Fourth" }))).toContain("auto_limit");
    expect(await refusal(save(growth, { name: "Fourth, off", enabled: false }))).toBe("saved");

    const done = await restaurantOn("partner");
    for (let i = 0; i < 10; i++) await save(done, { name: `On ${i}` });
    expect(await refusal(save(done, { name: "Eleventh" }))).toContain("auto_limit");

    const starter = await restaurantOn("starter");
    expect(await refusal(save(starter, { name: "Nope" }))).toContain("plan_required");
    expect(await refusal(save(starter, { name: "Draft", enabled: false }))).toBe("saved");
  });

  it("editing a running message does not count it twice, and switching one off frees a place", async () => {
    const growth = await restaurantOn("managed");
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push(await save(growth, { name: `On ${i}` }));
    expect(await refusal(save(growth, { id: ids[0]!, name: "Renamed" }))).toBe("saved");
    await save(growth, { id: ids[1]!, name: "On 1", enabled: false });
    expect(await refusal(save(growth, { name: "Now fits" }))).toBe("saved");
  });

  it("two We miss you messages with their own days each send, with their own waiting periods", async () => {
    const growth = await restaurantOn("managed");
    await pushGuest(growth.restaurantId, { lastVisitDaysAgo: 25 });
    await pushGuest(growth.restaurantId, { lastVisitDaysAgo: 70 });
    await save(growth, { name: "Gentle nudge", days: 21 });
    await save(growth, { name: "Big comeback", days: 60 });
    await runAuto(NOW);
    const campaigns = await campaignsOf(growth.restaurantId);
    expect(campaigns.map((row) => row["name"])).toEqual(["Big comeback (automatic)", "Gentle nudge (automatic)"]);
    const [big, gentle] = await Promise.all(
      campaigns.map((row) => db.owner`select est_recipients from campaign where code = ${row["code"] as string}`),
    );
    expect(big![0]!["est_recipients"]).toBe(1);
    expect(gentle![0]!["est_recipients"]).toBe(2);
    expect(new Set(campaigns.map((row) => row["code"])).size).toBe(2);
  });

  it("welcome goes to guests who joined that many days ago, not to old members", async () => {
    const growth = await restaurantOn("managed");
    await pushGuest(growth.restaurantId, { joinedDaysAgo: 4 });
    await pushGuest(growth.restaurantId, { joinedDaysAgo: 1 });
    await pushGuest(growth.restaurantId, { joinedDaysAgo: 200 });
    await save(growth, { name: "Welcome", kind: "welcome", days: 3 });
    await runAuto(NOW);
    const [row] = await db.owner`select est_recipients from campaign where restaurant_id = ${growth.restaurantId}`;
    expect(row!["est_recipients"]).toBe(1);
  });

  it("reward waiting goes to guests with an unused reward that has waited long enough", async () => {
    const growth = await restaurantOn("managed");
    const waiting = await pushGuest(growth.restaurantId);
    const fresh = await pushGuest(growth.restaurantId);
    const used = await pushGuest(growth.restaurantId);
    for (const [membership, daysAgo, status] of [[waiting, 10, "available"], [fresh, 2, "available"], [used, 10, "redeemed"]] as const) {
      await db.owner`insert into reward (restaurant_id, membership_id, description, status, earned_at)
        values (${growth.restaurantId}, ${membership}, 'Free coffee', ${status}, ${new Date(NOW.getTime() - daysAgo * DAY_MS)})`;
    }
    await save(growth, { name: "Reward waiting", kind: "reward_waiting", days: 7 });
    await runAuto(NOW);
    const [row] = await db.owner`select est_recipients, audience from campaign where restaurant_id = ${growth.restaurantId}`;
    expect(row!["est_recipients"]).toBe(1);
    expect((row!["audience"] as { topic: string }).topic).toBe("rewards");
  });

  it("after a move from Done for you to Growth only the 3 oldest keep running", async () => {
    const team = await restaurantOn("partner");
    await pushGuest(team.restaurantId, { lastVisitDaysAgo: 40 });
    for (let i = 0; i < 5; i++) {
      await save(team, { name: `Message ${i}` });
      await db.owner`update auto_message set created_at = ${new Date(NOW.getTime() - (10 - i) * DAY_MS)} where restaurant_id = ${team.restaurantId} and name = ${`Message ${i}`}`;
    }
    await db.owner`update restaurant set plan = 'managed' where id = ${team.restaurantId}`;
    await runAuto(NOW);
    const names = (await campaignsOf(team.restaurantId)).map((row) => row["name"]);
    expect(names).toEqual(["Message 0 (automatic)", "Message 1 (automatic)", "Message 2 (automatic)"]);
  });

  it("only the restaurant's own owner can delete, and deleting stops it", async () => {
    const mine = await restaurantOn("managed");
    const theirs = await restaurantOn("managed");
    const id = await save(mine, { name: "To delete" });
    const refused = await refusal(
      asApp(db.app, { restaurantId: theirs.restaurantId }, (tx) => tx`select delete_auto_message(${theirs.restaurantId}::uuid, ${theirs.ownerId}, ${id}::uuid)`),
    );
    expect(refused).toContain("not_found");
    await asApp(db.app, { restaurantId: mine.restaurantId }, (tx) => tx`select delete_auto_message(${mine.restaurantId}::uuid, ${mine.ownerId}, ${id}::uuid)`, { rollback: false });
    const [left] = await db.owner`select count(*)::int as n from auto_message where id = ${id}`;
    expect(left!["n"]).toBe(0);
  });
});
