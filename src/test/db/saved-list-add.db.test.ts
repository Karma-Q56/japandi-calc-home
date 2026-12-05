// @vitest-environment node
// Real-database check that guests can be added to a saved list, and only this restaurant's.
// Skipped unless DATABASE_URL_MIGRATE and DATABASE_URL_TEST are set. Never point at production.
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
import { addToSavedList, createSavedList } from "@/server/live-lists";
import type { Viewer } from "@/server/auth-viewer";

// Same stand-in for the Neon driver as the campaign tests: real SQL and row security, as app_user.
vi.mock("../../server/db", async () => {
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { sql } = await import("drizzle-orm");
  const postgres = (await import("postgres")).default;
  return {
    withContext: async (
      context: { databaseUrl: string; restaurantId?: string | null; isOperator?: boolean },
      callback: (transaction: unknown) => Promise<unknown>,
    ) => {
      const client = postgres(context.databaseUrl, { max: 1, prepare: false });
      try {
        return await drizzle(client).transaction(async (transaction) => {
          await transaction.execute(sql`
            select
              set_config('app.restaurant_id', ${context.restaurantId ?? ""}, true),
              set_config('app.customer_id', '', true),
              set_config('app.is_operator', ${context.isOperator ? "true" : "false"}, true)
          `);
          return callback({
            execute: async (query: unknown) => ({
              rows: await transaction.execute(query as never),
            }),
          });
        });
      } finally {
        await client.end();
      }
    },
  };
});

describe.skipIf(!dbTestsEnabled)("adding guests to a saved list (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();
  let viewer: Viewer;
  let first = "";
  let second = "";
  let stranger = "";

  beforeAll(async () => {
    process.env["DATABASE_URL"] = process.env["DATABASE_URL_TEST"];
    process.env["DATA_MODE"] = "live";
    db = connect();
    const mine = await makeRestaurant(db.owner, fixtures, { name: "List Cafe" });
    // Own guest lists come with Growth (db/migrations/0047).
    await db.owner`update restaurant set plan = 'managed' where id = ${mine.id}`;
    const other = await makeRestaurant(db.owner, fixtures, { name: "Other Cafe" });
    const join = async (restaurantId: string) =>
      makeMembership(db.owner, restaurantId, (await makeGuest(db.owner, fixtures)).id);
    first = await join(mine.id);
    second = await join(mine.id);
    stranger = await join(other.id);
    viewer = {
      userId: "t-list-owner",
      email: "owner@example.test",
      name: "Owner",
      role: "owner",
      restaurantId: mine.id,
    } as Viewer;
  });

  afterAll(async () => {
    if (!db) return;
    await cleanup(db.owner, fixtures);
    await db.close();
  });

  it("adds each guest once and leaves out another restaurant's guest", async () => {
    const made = await createSavedList(viewer, "Regulars", [first]);
    expect(made).toMatchObject({ ok: true });
    if (!made.ok) return;
    const added = await addToSavedList(viewer, made.id, [first, second, stranger]);
    expect(added).toEqual({ ok: true, name: "Regulars", guestCount: 2 });
  });

  it("refuses a guest and a list that is not there", async () => {
    const guest = { ...viewer, role: "guest" } as Viewer;
    expect((await addToSavedList(guest, crypto.randomUUID(), [first])).ok).toBe(false);
    expect((await addToSavedList(viewer, crypto.randomUUID(), [first])).ok).toBe(false);
  });
});
