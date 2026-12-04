// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

const sql = readFileSync(join(process.cwd(), "db/migrations/0045_sms_stop_all_dev.sql"), "utf8");

describe("0045_sms_stop_all_dev migration (text)", () => {
  it("is security definer with a locked search path, revoked from public and granted to the app only", () => {
    expect(sql).toMatch(/function record_sms_stop_all\(p_phone text, p_sender text, p_wording text\)\s+returns integer\s+language plpgsql security definer set search_path = public, pg_temp/);
    expect(sql).toMatch(/revoke all on function record_sms_stop_all\(text, text, text\) from public/);
    expect(sql).toMatch(/grant execute on function record_sms_stop_all\(text, text, text\) to app_user/);
    expect(sql).toMatch(/if not app_is_operator\(\) then/);
  });

  it("only ever turns texts off, and records consent for each change", () => {
    expect(sql).toMatch(/set marketing_sms = 'opted_out'/);
    expect(sql).not.toMatch(/'opted_in' where/);
    expect(sql).toMatch(/insert into consent_event/);
  });
});

describe.skipIf(!dbTestsEnabled)("STOP ALL (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();

  beforeAll(() => {
    db = connect();
  });

  afterAll(async () => {
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  it("opts the guest out of every restaurant, and nobody else", async () => {
    const first = await makeRestaurant(db.owner, fixtures, { status: "active" });
    const second = await makeRestaurant(db.owner, fixtures, { status: "active" });
    const guest = await makeGuest(db.owner, fixtures);
    const other = await makeGuest(db.owner, fixtures);
    const a = await makeMembership(db.owner, first.id, guest.id);
    const b = await makeMembership(db.owner, second.id, guest.id);
    const c = await makeMembership(db.owner, first.id, other.id);
    await db.owner`update membership set marketing_sms = 'opted_in' where id in (${a}, ${b}, ${c})`;
    const [phone] = await db.owner`select phone_e164 from customer where id = ${guest.id}`;

    const changed = await asApp(
      db.app,
      { operator: true },
      async (tx) => tx`select record_sms_stop_all(${phone!["phone_e164"] as string}, 'bulksms', 'STOP ALL') as n`,
      { rollback: false },
    );
    expect(Number(changed[0]!["n"])).toBe(2);

    const rows = await db.owner`select id, marketing_sms from membership where id in (${a}, ${b}, ${c})`;
    const state = Object.fromEntries(rows.map((row) => [row["id"] as string, row["marketing_sms"] as string]));
    expect(state[a]).toBe("opted_out");
    expect(state[b]).toBe("opted_out");
    expect(state[c]).toBe("opted_in");
    const [events] = await db.owner`
      select count(*)::int as n from consent_event
      where membership_id in (${a}, ${b}) and wording_version = 'sms-stop-all-1' and action = 'withdrawn'
    `;
    expect(events!["n"]).toBe(2);

    const again = await asApp(
      db.app,
      { operator: true },
      async (tx) => tx`select record_sms_stop_all(${phone!["phone_e164"] as string}, 'bulksms', 'STOP ALL') as n`,
      { rollback: false },
    );
    expect(Number(again[0]!["n"])).toBe(0);
  });

  it("refuses a non-operator caller", async () => {
    const error = await asApp(db.app, {}, async (tx) => tx`select record_sms_stop_all('+27820000000', 'bulksms', 'STOP ALL')`).then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).not.toBeNull();
    const cause = (error as { cause?: { code?: string } }).cause;
    expect(cause?.code ?? (error as { code?: string }).code).toBe("42501");
  });
});
