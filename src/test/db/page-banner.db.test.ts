// @vitest-environment node
// Real database tests for the banner picture on Your page (migration 0044): the same server code the
// screen calls (save, preview, remove, public read), run over the app_user role.
// Skips on a laptop unless both database addresses are set.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Viewer } from "../../server/auth-viewer";
import { loadBannerPreview, readPublicBanner, removeBanner, saveBanner } from "../../server/live-banner";
import { checkBannerFile } from "../../lib/banner-photo";
import {
  appUrl,
  cleanup,
  connect,
  dbTestsEnabled,
  makeAppUser,
  makeRestaurant,
  newFixtures,
  type DbConnections,
  type Fixtures,
} from "../db-fixture";

// Same shim as the other real-database tests: the app's withContext uses the Neon driver, which CI
// Postgres does not serve, so run the same steps over postgres-js.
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

// The smallest real file headers: enough for the signature check, not a picture anyone sees.
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 0xff, 0xd9]);
const webp = new Uint8Array([...Buffer.from("RIFF"), 20, 0, 0, 0, ...Buffer.from("WEBPVP8 "), 1, 2, 3, 4]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

describe("banner file check", () => {
  it("takes JPEG and WebP only, by their first bytes", () => {
    expect(checkBannerFile(jpeg)).toEqual({ ok: true, mime: "image/jpeg" });
    expect(checkBannerFile(webp)).toEqual({ ok: true, mime: "image/webp" });
    expect(checkBannerFile(png).ok).toBe(false);
    expect(checkBannerFile(new Uint8Array()).ok).toBe(false);
    expect(checkBannerFile(new Uint8Array(1024 * 1024 + 1).fill(0xff)).ok).toBe(false);
  });
});

describe.skipIf(!dbTestsEnabled)("banner picture (real database)", () => {
  let db: DbConnections;
  const fixtures: Fixtures = newFixtures();
  const savedEnv = process.env["DATABASE_URL"];

  beforeAll(() => {
    db = connect();
    process.env["DATABASE_URL"] = appUrl;
  });
  afterAll(async () => {
    await cleanup(db.owner, fixtures);
    await db.close();
    process.env["DATABASE_URL"] = savedEnv;
  });

  async function owned(status: "draft" | "active" = "draft", role: Viewer["role"] = "owner") {
    const { id, slug } = await makeRestaurant(db.owner, fixtures, { name: "Banner Cafe", status });
    const userId = await makeAppUser(db.owner, fixtures, { role, restaurantId: id });
    const viewer: Viewer = {
      userId,
      email: `${userId}@test.invalid`,
      name: "Owner",
      role,
      restaurantId: id,
      customerId: null,
      needsPhone: false,
    };
    return { id, slug, viewer };
  }

  const themeOf = async (id: string) => {
    const [row] = await db.owner`select theme from restaurant where id = ${id}`;
    return (row!["theme"] ?? {}) as Record<string, unknown>;
  };

  it("saves a banner, points the page at it and shows the owner a preview", async () => {
    const { id, slug, viewer } = await owned();
    expect(await saveBanner(viewer, jpeg)).toEqual({ ok: true, version: 1 });
    expect((await themeOf(id))["coverPhoto"]).toBe(`/r/${slug}/banner?v=1`);
    expect(await loadBannerPreview(viewer)).toBe(`data:image/jpeg;base64,${Buffer.from(jpeg).toString("base64")}`);

    expect(await saveBanner(viewer, webp)).toEqual({ ok: true, version: 2 });
    expect((await themeOf(id))["coverPhoto"]).toBe(`/r/${slug}/banner?v=2`);
    const [audit] = await db.owner`
      select count(*)::int as n from audit_event where restaurant_id = ${id} and action = 'banner_updated'
    `;
    expect(audit!["n"]).toBe(2);
  });

  it("serves the banner publicly only once the restaurant is active", async () => {
    const draft = await owned("draft");
    await saveBanner(draft.viewer, jpeg);
    expect(await readPublicBanner(draft.slug)).toBeNull();

    const live = await owned("active");
    await saveBanner(live.viewer, webp);
    const banner = await readPublicBanner(live.slug);
    expect(banner?.mime).toBe("image/webp");
    expect(banner?.version).toBe(1);
  });

  it("removes the banner and takes it off the page", async () => {
    const { id, viewer } = await owned("active");
    await saveBanner(viewer, jpeg);
    expect(await removeBanner(viewer)).toEqual({ ok: true, version: null });
    expect((await themeOf(id))["coverPhoto"]).toBeUndefined();
    expect(await loadBannerPreview(viewer)).toBeNull();
  });

  it("refuses guests, other files and other restaurants' banners", async () => {
    const { viewer } = await owned();
    expect((await saveBanner({ ...viewer, role: "guest" }, jpeg)).ok).toBe(false);
    expect((await saveBanner(viewer, png)).ok).toBe(false);

    const other = await owned();
    await saveBanner(other.viewer, jpeg);
    // Writing straight to the table as this restaurant cannot touch the other one's row.
    await expect(
      db.app.begin(async (tx) => {
        await tx`select set_config('app.restaurant_id', ${viewer.restaurantId!}, true)`;
        const changed = await tx`
          update restaurant_banner set image = ${Buffer.from(webp)} where restaurant_id = ${other.id} returning 1
        `;
        expect(changed).toHaveLength(0);
        await tx`
          insert into restaurant_banner (restaurant_id, image, mime) values (${other.id}, ${Buffer.from(webp)}, 'image/webp')
        `;
      }),
    ).rejects.toThrow(/row-level security|duplicate key/);
  });
});
