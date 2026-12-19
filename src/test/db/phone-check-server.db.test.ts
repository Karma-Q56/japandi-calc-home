// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPgRepos } from "../../server/repos/pg";
import {
  confirmPhoneCode,
  cleanPhoneCode,
  phoneCodeText,
  randomPhoneCode,
  sendPhoneCode,
  setPhoneCheckSmsProvider,
} from "../../server/live-phone-check";
import { saveWelcomeTreat } from "../../server/live-welcome-treat";
import type { Viewer } from "../../server/auth-viewer";
import type { SmsMessage } from "../../server/sms/types";
import {
  appUrl,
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

describe("phone code helpers", () => {
  it("makes six digit codes and reads what the guest typed", () => {
    for (let index = 0; index < 50; index++) expect(randomPhoneCode()).toMatch(/^[0-9]{6}$/);
    expect(cleanPhoneCode(" 123 456 ")).toBe("123456");
    expect(cleanPhoneCode("12345")).toBeNull();
    expect(cleanPhoneCode("1234567")).toBeNull();
    expect(phoneCodeText("123456")).toContain("123456");
    expect(phoneCodeText("123456")).not.toMatch(/[\u2013\u2014]/);
  });
});

describe.skipIf(!dbTestsEnabled)("number check from the server code (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();
  const sent: SmsMessage[] = [];
  let failSend = false;

  beforeAll(() => {
    db = connect();
    process.env["DATA_MODE"] = "live";
    process.env["DATABASE_URL"] = appUrl ?? "";
    process.env["PIN_PEPPER"] = "test-pepper-phone";
    setPhoneCheckSmsProvider({
      name: "test",
      send: async (message) => {
        if (failSend) throw new Error("down");
        sent.push(message);
        return { providerMessageId: `m-${sent.length}` };
      },
      parseDeliveryWebhook: async () => [],
      parseInboundWebhook: async () => [],
      verifyWebhook: async () => true,
    });
  });
  afterEach(() => {
    failSend = false;
  });
  afterAll(async () => {
    setPhoneCheckSmsProvider(null);
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  const guestViewer = (customerId: string, userId: string): Viewer =>
    ({ userId, role: "guest", restaurantId: null, customerId }) as unknown as Viewer;

  const lastCode = () => /([0-9]{6})/.exec(sent.at(-1)?.body ?? "")?.[1] ?? "";

  it("texts a code to the guest's own number, and the right code unlocks the treat", async () => {
    const place = await makeRestaurant(db.owner, fixtures, { status: "active" });
    await db.owner`update restaurant set welcome_treat = 'A free soft drink' where id = ${place.id}`;
    const guest = await makeGuest(db.owner, fixtures);
    const membership = await makeMembership(db.owner, place.id, guest.id);
    const viewer = guestViewer(guest.id, guest.userId);
    const [phone] = await db.owner`select phone_e164 from customer where id = ${guest.id}`;

    const first = await sendPhoneCode(viewer);
    expect(first.ok).toBe(true);
    expect(sent.at(-1)?.to).toBe(phone!["phone_e164"]);
    const [stored] = await db.owner`select code_hash from phone_check_code where customer_id = ${guest.id}`;
    expect(stored!["code_hash"]).not.toContain(lastCode());

    const wrong = lastCode() === "000000" ? "111111" : "000000";
    expect(await confirmPhoneCode(viewer, wrong)).toEqual({ ok: false, message: "That code is not right. Check the text and try again." });
    expect(await confirmPhoneCode(viewer, "12")).toMatchObject({ ok: false });
    expect(await confirmPhoneCode(viewer, lastCode())).toEqual({ ok: true, message: "Number confirmed." });
    const rewards = await db.owner`select description from reward where membership_id = ${membership} and source = 'welcome' and status = 'available'`;
    expect(rewards.map((row) => row["description"])).toEqual(["A free soft drink"]);
    expect(await sendPhoneCode(viewer)).toEqual({ ok: false, message: "Your number is already confirmed." });
  });

  it("says so plainly when the text cannot be sent", async () => {
    const guest = await makeGuest(db.owner, fixtures);
    failSend = true;
    const result = await sendPhoneCode(guestViewer(guest.id, guest.userId));
    expect(result).toEqual({ ok: false, message: "We could not send the text right now. Try again in a minute." });
  });

  it("refuses owners and signed out callers", async () => {
    const place = await makeRestaurant(db.owner, fixtures, { status: "active" });
    const owner = { userId: "o", role: "owner", restaurantId: place.id, customerId: null } as unknown as Viewer;
    expect((await sendPhoneCode(owner)).ok).toBe(false);
    expect((await sendPhoneCode(null)).ok).toBe(false);
    expect((await confirmPhoneCode(null, "123456")).ok).toBe(false);
  });

  it("a guest who already confirmed gets the treat when joining a new place", async () => {
    const place = await makeRestaurant(db.owner, fixtures, { status: "active" });
    await db.owner`update restaurant set welcome_treat = 'A free starter' where id = ${place.id}`;
    const guest = await makeGuest(db.owner, fixtures);
    await db.owner`update customer set phone_checked_at = now() where id = ${guest.id}`;
    const repos = createPgRepos({ databaseUrl: appUrl ?? "" });
    const joined = await repos.joinCard({ slug: place.slug!, customerId: guest.id, marketingSms: false, source: "link" });
    const rewards = await db.owner`select description from reward where membership_id = ${joined.membershipId} and source = 'welcome'`;
    expect(rewards).toHaveLength(1);
    // Joining again does not give a second one.
    await repos.joinCard({ slug: place.slug!, customerId: guest.id, marketingSms: false, source: "link" });
    const again = await db.owner`select count(*)::int as n from reward where membership_id = ${joined.membershipId} and source = 'welcome'`;
    expect(again[0]!["n"]).toBe(1);
  });

  it("a guest who has not confirmed joins with no treat yet", async () => {
    const place = await makeRestaurant(db.owner, fixtures, { status: "active" });
    await db.owner`update restaurant set welcome_treat = 'A free starter' where id = ${place.id}`;
    const guest = await makeGuest(db.owner, fixtures);
    const repos = createPgRepos({ databaseUrl: appUrl ?? "" });
    const joined = await repos.joinCard({ slug: place.slug!, customerId: guest.id, marketingSms: false, source: "link" });
    const rewards = await db.owner`select 1 from reward where membership_id = ${joined.membershipId} and source = 'welcome'`;
    expect(rewards).toHaveLength(0);
  });

  it("the owner saves and clears the treat; guests and other places cannot", async () => {
    const place = await makeRestaurant(db.owner, fixtures, { status: "active" });
    const userId = await makeAppUser(db.owner, fixtures, { role: "owner", restaurantId: place.id });
    const owner = { userId, role: "owner", restaurantId: place.id, customerId: null } as unknown as Viewer;
    expect(await saveWelcomeTreat(owner, "  A free   soft drink ")).toMatchObject({ ok: true, treat: "A free soft drink" });
    let [row] = await db.owner`select welcome_treat from restaurant where id = ${place.id}`;
    expect(row!["welcome_treat"]).toBe("A free soft drink");
    expect((await saveWelcomeTreat(owner, "x".repeat(61))).ok).toBe(false);
    expect(await saveWelcomeTreat(owner, "")).toMatchObject({ ok: true, treat: null });
    [row] = await db.owner`select welcome_treat from restaurant where id = ${place.id}`;
    expect(row!["welcome_treat"]).toBeNull();
    const guest = await makeGuest(db.owner, fixtures);
    expect((await saveWelcomeTreat(guestViewer(guest.id, guest.userId), "A free cake")).ok).toBe(false);
    expect((await saveWelcomeTreat(null, "A free cake")).ok).toBe(false);
  });
});
