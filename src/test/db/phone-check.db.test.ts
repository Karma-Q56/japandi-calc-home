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

const code = readFileSync(join(process.cwd(), "db/migrations/0054_phone_check_dev.sql"), "utf8").replace(/--.*$/gm, "");

describe("0054_phone_check_dev migration (text)", () => {
  it("every function is security definer with a locked search path, revoked from public and granted to the app", () => {
    for (const [name, args] of [
      ["give_welcome_treat", "uuid"],
      ["start_phone_check", "uuid, text"],
      ["confirm_phone_check", "uuid, text"],
    ] as const) {
      const body = code.slice(code.indexOf(`create or replace function ${name}(`));
      expect(body).toMatch(/language plpgsql security definer set search_path = public, pg_temp/);
      expect(code).toContain(`revoke all on function ${name}(${args}) from public;`);
      expect(code).toContain(`grant execute on function ${name}(${args}) to app_user;`);
    }
  });

  it("checks the caller is that guest, and never touches role, plan or credit", () => {
    expect(code.match(/if app_customer\(\) is distinct from p_customer then/g)?.length).toBe(2);
    expect(code).toMatch(/if not app_is_operator\(\) and app_customer\(\) is distinct from m\.customer_id then/);
    expect(code).not.toMatch(/\bset\s+(role|plan|sms_credit)/i);
    expect(code).not.toMatch(/sms_credit|credit_ledger/i);
  });

  it("keeps the code tables away from the app", () => {
    expect(code).toContain("alter table phone_check_code enable row level security;");
    expect(code).toContain("alter table welcome_treat_given enable row level security;");
    expect(code).not.toMatch(/grant [a-z, ]+ on phone_check_code/);
    expect(code).not.toMatch(/grant [a-z, ]+ on welcome_treat_given/);
  });
});

describe.skipIf(!dbTestsEnabled)("guest number check (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();
  const hashA = "a".repeat(64);
  const hashB = "b".repeat(64);

  beforeAll(() => {
    db = connect();
  });
  afterAll(async () => {
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  const start = (asCustomer: string, customer: string, hash = hashA) =>
    asApp(
      db.app,
      { customerId: asCustomer },
      (tx) => tx`select out_result, out_phone from start_phone_check(${customer}::uuid, ${hash})`,
      { rollback: false },
    ).then((rows) => rows[0]!["out_result"] as string);

  const confirm = (asCustomer: string, customer: string, hash: string) =>
    asApp(
      db.app,
      { customerId: asCustomer },
      (tx) => tx`select confirm_phone_check(${customer}::uuid, ${hash}) as outcome`,
      { rollback: false },
    ).then((rows) => rows[0]!["outcome"] as string);

  const welcomeRewards = (membership: string) =>
    db.owner`select description, expires_at is not null as expires from reward where membership_id = ${membership} and source = 'welcome'`;

  const placeWithTreat = async (treat: string | null) => {
    const place = await makeRestaurant(db.owner, fixtures, { status: "active" });
    await db.owner`update restaurant set welcome_treat = ${treat} where id = ${place.id}`;
    return place;
  };

  it("sends, then confirms with the right code and gives the welcome treat once", async () => {
    const place = await placeWithTreat("A free soft drink");
    const guest = await makeGuest(db.owner, fixtures);
    const membership = await makeMembership(db.owner, place.id, guest.id);

    expect(await confirm(guest.id, guest.id, hashA)).toBe("none");
    expect(await start(guest.id, guest.id)).toBe("send");
    expect(await start(guest.id, guest.id)).toBe("wait");
    expect(await confirm(guest.id, guest.id, hashB)).toBe("wrong");
    expect(await welcomeRewards(membership)).toHaveLength(0);
    expect(await confirm(guest.id, guest.id, hashA)).toBe("ok");
    const rewards = await welcomeRewards(membership);
    expect(rewards).toHaveLength(1);
    expect(rewards[0]!["description"]).toBe("A free soft drink");
    expect(rewards[0]!["expires"]).toBe(true);

    expect(await confirm(guest.id, guest.id, hashA)).toBe("already");
    expect(await start(guest.id, guest.id)).toBe("already");
    const [row] = await db.owner`select phone_checked_at is not null as checked from customer where id = ${guest.id}`;
    expect(row!["checked"]).toBe(true);
    const sends = await db.owner`select count(*)::int as n from phone_check_send where customer_id = ${guest.id}`;
    expect(sends[0]!["n"]).toBe(1);

    // Calling the treat again gives nothing more.
    await asApp(db.app, { customerId: guest.id }, (tx) => tx`select give_welcome_treat(${membership}::uuid)`, { rollback: false });
    expect(await welcomeRewards(membership)).toHaveLength(1);
  });

  it("locks the code after three wrong tries", async () => {
    const guest = await makeGuest(db.owner, fixtures);
    expect(await start(guest.id, guest.id)).toBe("send");
    expect(await confirm(guest.id, guest.id, hashB)).toBe("wrong");
    expect(await confirm(guest.id, guest.id, hashB)).toBe("wrong");
    expect(await confirm(guest.id, guest.id, hashB)).toBe("locked");
    expect(await confirm(guest.id, guest.id, hashA)).toBe("locked");
  });

  it("refuses a code that has run out", async () => {
    const guest = await makeGuest(db.owner, fixtures);
    expect(await start(guest.id, guest.id)).toBe("send");
    await db.owner`update phone_check_code set expires_at = now() - interval '1 second' where customer_id = ${guest.id}`;
    expect(await confirm(guest.id, guest.id, hashA)).toBe("expired");
  });

  it("stops at five codes a day", async () => {
    const guest = await makeGuest(db.owner, fixtures);
    for (let index = 0; index < 5; index++) {
      expect(await start(guest.id, guest.id)).toBe("send");
      await db.owner`update phone_check_code set sent_at = now() - interval '2 minutes' where customer_id = ${guest.id}`;
    }
    expect(await start(guest.id, guest.id)).toBe("too_many");
  });

  it("refuses another guest, a restaurant and a signed out caller", async () => {
    const guest = await makeGuest(db.owner, fixtures);
    const other = await makeGuest(db.owner, fixtures);
    const place = await placeWithTreat("A free starter");
    const membership = await makeMembership(db.owner, place.id, guest.id);
    await expect(start(other.id, guest.id)).rejects.toThrow();
    await expect(confirm(other.id, guest.id, hashA)).rejects.toThrow();
    await expect(
      asApp(db.app, { restaurantId: place.id }, (tx) => tx`select out_result from start_phone_check(${guest.id}::uuid, ${hashA})`),
    ).rejects.toThrow();
    await expect(
      asApp(db.app, {}, (tx) => tx`select confirm_phone_check(${guest.id}::uuid, ${hashA})`),
    ).rejects.toThrow();
    await expect(
      asApp(db.app, { customerId: other.id }, (tx) => tx`select give_welcome_treat(${membership}::uuid)`),
    ).rejects.toThrow();
    // The app cannot read the codes or the treat list, nor confirm a number by hand.
    await expect(asApp(db.app, { customerId: guest.id }, (tx) => tx`select * from phone_check_code`)).rejects.toThrow(/permission denied/);
    await expect(
      asApp(db.app, { customerId: guest.id }, (tx) => tx`insert into welcome_treat_given (restaurant_id, phone_key) values (${place.id}, 'x')`),
    ).rejects.toThrow();
  });

  it("gives no treat without one set, and one per number per restaurant even with a new login", async () => {
    const noTreat = await placeWithTreat(null);
    const withTreat = await placeWithTreat("A free coffee");
    const guest = await makeGuest(db.owner, fixtures);
    const plain = await makeMembership(db.owner, noTreat.id, guest.id);
    const treated = await makeMembership(db.owner, withTreat.id, guest.id);
    expect(await start(guest.id, guest.id)).toBe("send");
    expect(await confirm(guest.id, guest.id, hashA)).toBe("ok");
    expect(await welcomeRewards(plain)).toHaveLength(0);
    expect(await welcomeRewards(treated)).toHaveLength(1);

    // The same number on a new login (the old one deleted) gets no second treat there.
    const [phoneRow] = await db.owner`select phone_e164 from customer where id = ${guest.id}`;
    const phone = phoneRow!["phone_e164"] as string;
    await db.owner`update customer set phone_e164 = ${`+2783${phone.slice(-7)}`}, erased_at = now() where id = ${guest.id}`;
    const again = await makeGuest(db.owner, fixtures);
    await db.owner`update customer set phone_e164 = ${phone}, phone_checked_at = now() where id = ${again.id}`;
    const second = await makeMembership(db.owner, withTreat.id, again.id);
    await asApp(db.app, { customerId: again.id }, (tx) => tx`select give_welcome_treat(${second}::uuid)`, { rollback: false });
    expect(await welcomeRewards(second)).toHaveLength(0);
  });

  it("an owner cannot confirm a guest's number", async () => {
    const place = await placeWithTreat("A free soft drink");
    const guest = await makeGuest(db.owner, fixtures);
    await makeMembership(db.owner, place.id, guest.id);
    await asApp(db.app, { restaurantId: place.id }, (tx) => tx`update customer set phone_checked_at = now() where id = ${guest.id}`, { rollback: false }).catch(() => null);
    const [row] = await db.owner`select phone_checked_at is null as unchecked from customer where id = ${guest.id}`;
    expect(row!["unchecked"]).toBe(true);
  });
});
