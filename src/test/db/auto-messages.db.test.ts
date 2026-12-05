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
  token,
  type DbConnections,
  type Fixtures,
} from "../db-fixture";

const sql = readFileSync(join(process.cwd(), "db/migrations/0046_auto_messages_dev.sql"), "utf8");
const code = sql.replace(/--.*$/gm, "");

describe("0046_auto_messages_dev migration (text)", () => {
  it("keeps every function security definer with a locked search path and revoked from public", () => {
    for (const name of ["save_auto_message", "campaign_audience_ids", "run_auto_messages"]) {
      expect(code).toMatch(new RegExp(`function ${name}\\(`));
      expect(code).toMatch(new RegExp(`revoke all on function ${name}\\([^)]*\\) from public`));
    }
    expect(code.match(/security definer set search_path = public, pg_temp/g)?.length).toBe(3);
  });

  it("never lets the app call the guest picker directly, and only reads auto_message", () => {
    expect(code).not.toMatch(/grant execute on function campaign_audience_ids/);
    expect(code).toMatch(/grant select on auto_message to app_user/);
    expect(code).not.toMatch(/grant (insert|update|delete)[^;]*auto_message/);
    expect(code).toMatch(/alter table auto_message force row level security/);
  });

  it("checks the owner in save and the operator in the nightly run", () => {
    expect(code).toMatch(/caller_restaurant is distinct from p_restaurant/);
    expect(code).toMatch(/function run_auto_messages[\s\S]*?if not app_is_operator\(\) then/);
  });
});

// 08:00 SAST on 15 June 2026, when the nightly job runs. Fixed, so the tests never depend on today.
const NOW = new Date("2026-06-15T06:00:00Z");
const DAY_MS = 86_400_000;
const TODAY_CODE = "260615";

describe.skipIf(!dbTestsEnabled)("automatic messages (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();

  beforeAll(() => {
    db = connect();
  });

  afterAll(async () => {
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  const operator = <T>(work: (tx: Parameters<Parameters<typeof asApp>[2]>[0]) => Promise<T>) =>
    asApp(db.app, { operator: true }, work, { rollback: false });

  const runAuto = async (at: Date) =>
    Number((await operator((tx) => tx`select run_auto_messages(${at}::timestamptz) as n`))[0]!["n"]);

  async function restaurantWithOwner(creditCents: number) {
    const restaurant = await makeRestaurant(db.owner, fixtures, { status: "active", name: "Auto Cafe" });
    await db.owner`update restaurant set plan = 'managed' where id = ${restaurant.id}`;
    const ownerId = await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: restaurant.id });
    if (creditCents > 0) {
      await db.owner`
        insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, created_by)
        values (${restaurant.id}, 'topup', ${creditCents}, ${`fx-${token()}`}, 'test')`;
    }
    return { restaurantId: restaurant.id, ownerId };
  }

  async function guest(restaurantId: string, values: { lastVisitDaysAgo?: number; birthday?: string; stamps?: number } = {}) {
    const customer = await makeGuest(db.owner, fixtures);
    const membershipId = await makeMembership(db.owner, restaurantId, customer.id);
    await db.owner`
      update membership set marketing_sms = 'opted_in', marketing_push = 'opted_in',
        joined_at = ${new Date(NOW.getTime() - 200 * DAY_MS)},
        last_visit_at = ${values.lastVisitDaysAgo === undefined ? null : new Date(NOW.getTime() - values.lastVisitDaysAgo * DAY_MS)},
        stamps_current = ${values.stamps ?? 0}
      where id = ${membershipId}`;
    if (values.birthday) await db.owner`update customer set birthday = ${values.birthday}::date where id = ${customer.id}`;
    return { membershipId, customerId: customer.id };
  }

  const save = (ownerId: string, restaurantId: string, kind: string, channel: string, extra: { days?: number; remaining?: number } = {}) =>
    asApp(db.app, { restaurantId }, (tx) =>
      tx`select save_auto_message(${restaurantId}::uuid, ${ownerId}, null, 'Test message', ${kind}, true, ${channel}, 'Hi {first_name}',
        ${extra.days ?? 30}::integer, ${extra.remaining ?? 1}::integer, 1)`,
      { rollback: false },
    );

  const campaignsOf = (restaurantId: string) =>
    db.owner`select code, channel, status, est_recipients, est_cost_cents, scheduled_at, created_by, audience
             from campaign where restaurant_id = ${restaurantId} order by code`;

  it("only the restaurant's own owner or manager can save, and the app cannot write the table directly", async () => {
    const mine = await restaurantWithOwner(0);
    const theirs = await restaurantWithOwner(0);
    await save(mine.ownerId, mine.restaurantId, "miss_you", "push");
    const refused = await asApp(db.app, { restaurantId: theirs.restaurantId }, (tx) =>
      tx`select save_auto_message(${theirs.restaurantId}::uuid, ${mine.ownerId}, null, 'x', 'miss_you', true, 'push', 'x', 30, 1, 1)`,
    ).then(() => null, (error: unknown) => error);
    expect(refused).not.toBeNull();
    const direct = await asApp(db.app, { restaurantId: mine.restaurantId }, (tx) =>
      tx`insert into auto_message (restaurant_id, name, kind, body) values (${mine.restaurantId}, 'x', 'birthday', 'x')`,
    ).then(() => null, (error: unknown) => error);
    expect(direct).not.toBeNull();
    const seen = await asApp(db.app, { restaurantId: theirs.restaurantId }, (tx) =>
      tx`select count(*)::int as n from auto_message where restaurant_id = ${mine.restaurantId}`,
    );
    expect(seen[0]!["n"]).toBe(0);
  });

  it("we miss you: one campaign at 10:00 for guests away long enough, once a day, then not again for 60 days", async () => {
    const { restaurantId, ownerId } = await restaurantWithOwner(10_000);
    const away = await guest(restaurantId, { lastVisitDaysAgo: 40 });
    await guest(restaurantId, { lastVisitDaysAgo: 5 });
    await guest(restaurantId); // never visited: not "missed"
    await save(ownerId, restaurantId, "miss_you", "sms", { days: 30 });

    expect(await runAuto(NOW)).toBeGreaterThanOrEqual(1);
    let campaigns = await campaignsOf(restaurantId);
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0]).toMatchObject({ code: expect.stringMatching(new RegExp(`^A[0-9A-F]{5}${TODAY_CODE}$`)), channel: "sms", status: "scheduled", est_recipients: 1, est_cost_cents: 45, created_by: "system" });
    expect((campaigns[0]!["scheduled_at"] as Date).toISOString()).toBe("2026-06-15T08:00:00.000Z");
    const [held] = await db.owner`select sum(amount_cents)::int as n from credit_ledger where restaurant_id = ${restaurantId} and entry_type = 'reserve'`;
    expect(held!["n"]).toBe(-45);

    // Running again the same day makes nothing new.
    await runAuto(new Date(NOW.getTime() + 60_000));
    expect(await campaignsOf(restaurantId)).toHaveLength(1);

    // The sender starts it at 10:00 and queues one text for the away guest only.
    const ten = new Date("2026-06-15T08:00:00Z");
    await operator((tx) => tx`select * from claim_due_campaigns(${ten}::timestamptz, 50)`);
    const [camp] = await db.owner`select id from campaign where restaurant_id = ${restaurantId}`;
    await operator((tx) => tx`select queue_campaign_messages(${camp!["id"] as string}::uuid, ${ten}::timestamptz)`);
    const queued = await db.owner`select membership_id, channel from message where campaign_id = ${camp!["id"] as string}`;
    expect(queued.map((row) => row["membership_id"])).toEqual([away.membershipId]);
    await db.owner`update message set status = 'sent' where campaign_id = ${camp!["id"] as string}`;

    // Tomorrow the same guest is still away but already had it: no campaign.
    await runAuto(new Date(NOW.getTime() + DAY_MS));
    campaigns = await campaignsOf(restaurantId);
    expect(campaigns).toHaveLength(1);
  });

  it("birthday: only guests whose birthday is today", async () => {
    const { restaurantId, ownerId } = await restaurantWithOwner(0);
    await guest(restaurantId, { birthday: "1999-06-15", lastVisitDaysAgo: 3 });
    await guest(restaurantId, { birthday: "1999-06-16", lastVisitDaysAgo: 3 });
    await db.owner`insert into push_subscription (customer_id, endpoint, p256dh, auth)
      select m.customer_id, ${`https://push.example/${token()}/`} || m.customer_id::text, 'p', 'a'
      from membership m where m.restaurant_id = ${restaurantId}`;
    await save(ownerId, restaurantId, "birthday", "push");
    await runAuto(NOW);
    const campaigns = await campaignsOf(restaurantId);
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0]).toMatchObject({ code: expect.stringMatching(new RegExp(`^A[0-9A-F]{5}${TODAY_CODE}$`)), channel: "push", est_recipients: 1, est_cost_cents: 0 });
    expect((campaigns[0]!["audience"] as { topic: string }).topic).toBe("rewards");
  });

  it("almost at your reward: guests within the chosen stamps, not empty cards", async () => {
    const { restaurantId, ownerId } = await restaurantWithOwner(10_000);
    const [r] = await db.owner`select stamps_required from restaurant where id = ${restaurantId}`;
    const required = Number(r!["stamps_required"]);
    await guest(restaurantId, { stamps: required - 1, lastVisitDaysAgo: 2 });
    await guest(restaurantId, { stamps: required - 2, lastVisitDaysAgo: 2 });
    await guest(restaurantId, { stamps: 0, lastVisitDaysAgo: 2 });
    await save(ownerId, restaurantId, "almost_reward", "sms", { remaining: 1 });
    await runAuto(NOW);
    const campaigns = await campaignsOf(restaurantId);
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0]).toMatchObject({ code: expect.stringMatching(new RegExp(`^A[0-9A-F]{5}${TODAY_CODE}$`)), est_recipients: 1 });
  });

  it("not enough credit: a text-only message is skipped with a note, Both goes out as push only", async () => {
    const poor = await restaurantWithOwner(0);
    await guest(poor.restaurantId, { lastVisitDaysAgo: 40 });
    await save(poor.ownerId, poor.restaurantId, "miss_you", "sms");
    await runAuto(NOW);
    expect(await campaignsOf(poor.restaurantId)).toHaveLength(0);
    const [note] = await db.owner`select meta from audit_event where restaurant_id = ${poor.restaurantId} and action = 'auto_message_skipped'`;
    expect(note!["meta"]).toMatchObject({ reason: "not_enough_credit" });

    const both = await restaurantWithOwner(0);
    const g = await guest(both.restaurantId, { lastVisitDaysAgo: 40 });
    await db.owner`insert into push_subscription (customer_id, endpoint, p256dh, auth) values (${g.customerId}, ${`https://push.example/${token()}`}, 'p', 'a')`;
    await save(both.ownerId, both.restaurantId, "miss_you", "both");
    await runAuto(NOW);
    const campaigns = await campaignsOf(both.restaurantId);
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0]).toMatchObject({ channel: "push", est_cost_cents: 0 });
  });

  it("makes nothing for draft restaurants, switched-off messages or after 20:00", async () => {
    const draft = await makeRestaurant(db.owner, fixtures, { status: "draft" });
    await db.owner`update restaurant set plan = 'managed' where id = ${draft.id}`;
    const draftOwner = await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: draft.id });
    await guest(draft.id, { lastVisitDaysAgo: 40 });
    await save(draftOwner, draft.id, "miss_you", "push");
    const late = await restaurantWithOwner(0);
    await guest(late.restaurantId, { lastVisitDaysAgo: 40 });
    await save(late.ownerId, late.restaurantId, "miss_you", "push");
    await db.owner`update auto_message set enabled = false where restaurant_id = ${late.restaurantId}`;
    await runAuto(NOW);
    expect(await campaignsOf(draft.id)).toHaveLength(0);
    expect(await campaignsOf(late.restaurantId)).toHaveLength(0);
    await db.owner`update auto_message set enabled = true where restaurant_id = ${late.restaurantId}`;
    expect(await runAuto(new Date("2026-06-15T18:30:00Z"))).toBe(0);
  });

  it("Starter can save the wording but not switch it on, and a Starter restaurant is never sent one", async () => {
    const { restaurantId, ownerId } = await restaurantWithOwner(10_000);
    await guest(restaurantId, { lastVisitDaysAgo: 40 });
    await db.owner`update restaurant set plan = 'starter' where id = ${restaurantId}`;
    const refused = await save(ownerId, restaurantId, "miss_you", "sms").then(() => null, (error: unknown) => error);
    expect(String((refused as { message?: string })?.message ?? refused)).toContain("plan_required");
    await asApp(db.app, { restaurantId }, (tx) =>
      tx`select save_auto_message(${restaurantId}::uuid, ${ownerId}, null, 'Off one', 'miss_you', false, 'sms', 'Hi', 30, 1, 1)`,
      { rollback: false },
    );
    // Switched on while on Growth, then moved to Starter: nothing goes out.
    await db.owner`update auto_message set enabled = true where restaurant_id = ${restaurantId}`;
    await runAuto(NOW);
    expect(await campaignsOf(restaurantId)).toHaveLength(0);
  });

  it("refuses a non-operator for the nightly run and the guest picker", async () => {
    for (const query of [
      (tx: Parameters<Parameters<typeof asApp>[2]>[0]) => tx`select run_auto_messages(now())`,
      (tx: Parameters<Parameters<typeof asApp>[2]>[0]) => tx`select * from campaign_audience_ids(gen_random_uuid(), '{"type":"everyone"}'::jsonb, now(), 'sms')`,
    ]) {
      const error = await asApp(db.app, {}, query).then(() => null, (caught: unknown) => caught);
      expect(error).not.toBeNull();
    }
  });
});
