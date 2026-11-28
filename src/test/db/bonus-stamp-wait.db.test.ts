// @vitest-environment node
// Real-database check that a bonus stamp does not block the guest's own visit.
// Skipped unless DATABASE_URL_MIGRATE and DATABASE_URL_TEST are set. Never point at production.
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
  token,
  type DbConnections,
  type Fixtures,
} from "../db-fixture";

describe.skipIf(!dbTestsEnabled)("the wait between stamps (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();
  let restaurantId = "";
  let membershipId = "";

  beforeAll(async () => {
    db = connect();
    restaurantId = (await makeRestaurant(db.owner, fixtures, { status: "active" })).id;
    const guest = await makeGuest(db.owner, fixtures);
    membershipId = await makeMembership(db.owner, restaurantId, guest.id);
    await db.owner.begin(async (tx) => {
      await tx`select set_config('app.is_operator', 'true', true)`;
      await tx`
        insert into stamp_event (restaurant_id, membership_id, idempotency_key, reason)
        values (${restaurantId}, ${membershipId}, ${token()}, 'bonus')
      `;
    });
  });

  afterAll(async () => {
    if (!db) return;
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  it("stamps a visit just after a bonus stamp, then makes a second visit wait", async () => {
    const results = await asApp(db.app, { restaurantId }, async (tx) => {
      const stamp = async () => {
        const [row] = await tx`
          select out_result from record_stamp(${restaurantId}, ${membershipId}, null, ${token()})
        `;
        return row!["out_result"] as string;
      };
      return [await stamp(), await stamp()];
    });
    expect(results).toEqual(["stamped", "too_soon"]);
  });
});
