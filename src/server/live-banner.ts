import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { checkBannerFile, type BannerMime } from "@/lib/banner-photo";

// Live: the banner picture on a restaurant's public page (migration 0044).
//
// SECURITY:
// - The restaurant comes from the server session (viewer.restaurantId), never from the browser.
// - Writes run with that restaurant's context, so row security only lets it change its own banner.
// - The bytes are checked (size and file signature) before they are stored. Only JPEG or WebP.

const databaseUrl = () => {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
};

const canManage = (viewer: Viewer | null): viewer is Viewer & { restaurantId: string } =>
  !!viewer && (viewer.role === "owner" || viewer.role === "manager") && viewer.restaurantId !== null;

export type BannerResult = { ok: true; version: number | null } | { ok: false; message: string };

/** The signed-in restaurant's banner as a data link, so the owner sees it before the page is published. */
export async function loadBannerPreview(viewer: Viewer | null): Promise<string | null> {
  if (!canManage(viewer)) return null;
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      const result = await transaction.execute<{ image: Buffer; mime: string }>(sql`
        select image, mime from restaurant_banner where restaurant_id = ${viewer.restaurantId} limit 1
      `);
      const row = result.rows[0];
      return row ? `data:${row.mime};base64,${Buffer.from(row.image).toString("base64")}` : null;
    },
  );
}

/** Store a new banner, bump its version, point the public page at it and write an audit event. */
export async function saveBanner(viewer: Viewer | null, image: Uint8Array): Promise<BannerResult> {
  if (!canManage(viewer)) return { ok: false, message: "Only this restaurant can change its banner." };
  const check = checkBannerFile(image);
  if (!check.ok) return check;
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      const limit = await transaction.execute<{ n: number }>(sql`
        select count(*)::int as n from rate_limit_hit
        where bucket = 'banner-save' and key = ${viewer.userId}
          and created_at > now() - interval '1 hour'
      `);
      if (Number(limit.rows[0]?.n ?? 0) >= 20) {
        return { ok: false as const, message: "Too many banner changes in an hour. Try again later." };
      }
      await transaction.execute(sql`
        insert into rate_limit_hit (bucket, key) values ('banner-save', ${viewer.userId})
      `);
      const result = await transaction.execute<{ version: number }>(sql`
        insert into restaurant_banner (restaurant_id, image, mime, version, updated_at)
        values (${viewer.restaurantId}, ${Buffer.from(image)}, ${check.mime}, 1, now())
        on conflict (restaurant_id) do update
          set image = excluded.image,
              mime = excluded.mime,
              version = restaurant_banner.version + 1,
              updated_at = now()
        returning version
      `);
      const row = result.rows[0];
      if (!row) return { ok: false as const, message: "Could not save the banner." };
      await transaction.execute(sql`select sync_owner_banner(${viewer.userId})`);
      await transaction.execute(sql`
        insert into audit_event
          (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
        values
          ('owner', ${viewer.userId}, ${viewer.restaurantId}, 'banner_updated',
           'restaurant', ${viewer.restaurantId}, ${JSON.stringify({ version: Number(row.version) })}::jsonb)
      `);
      return { ok: true as const, version: Number(row.version) };
    },
  );
}

/** Take the banner off the public page. */
export async function removeBanner(viewer: Viewer | null): Promise<BannerResult> {
  if (!canManage(viewer)) return { ok: false, message: "Only this restaurant can change its banner." };
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      await transaction.execute(sql`
        delete from restaurant_banner where restaurant_id = ${viewer.restaurantId}
      `);
      await transaction.execute(sql`select sync_owner_banner(${viewer.userId})`);
      await transaction.execute(sql`
        insert into audit_event
          (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
        values
          ('owner', ${viewer.userId}, ${viewer.restaurantId}, 'banner_removed',
           'restaurant', ${viewer.restaurantId}, '{}'::jsonb)
      `);
      return { ok: true as const, version: null };
    },
  );
}

/** The picture for a restaurant's public banner route, only for an active restaurant. */
export async function readPublicBanner(
  slug: string,
): Promise<{ image: Uint8Array; mime: BannerMime; version: number } | null> {
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: null, isOperator: false },
    async (transaction) => {
      const result = await transaction.execute<{ image: Buffer; mime: BannerMime; version: number }>(sql`
        select b.image, b.mime, b.version
        from restaurant_banner b
        join restaurant r on r.id = b.restaurant_id
        where r.slug = ${slug} and r.status = 'active'
        limit 1
      `);
      const row = result.rows[0];
      return row ? { image: new Uint8Array(row.image), mime: row.mime, version: Number(row.version) } : null;
    },
  );
}
