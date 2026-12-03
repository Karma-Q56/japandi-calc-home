import { sql } from "drizzle-orm";
import type { StartFacts } from "@/lib/start-steps";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";

// Live: what the owner has done so far, for the Getting started list on the home screen.
// Read only, with the restaurant's own context. The restaurant comes from the server session.

export type LiveStart = {
  restaurantId: string;
  slug: string;
  facts: Omit<StartFacts, "printedQr">;
};

export async function loadStart(viewer: Viewer | null): Promise<LiveStart | null> {
  if (!viewer || (viewer.role !== "owner" && viewer.role !== "manager") || !viewer.restaurantId) {
    return null;
  }
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  const restaurantId = viewer.restaurantId;
  return withContext({ databaseUrl: url, restaurantId, isOperator: false }, async (transaction) => {
    const result = await transaction.execute<{
      slug: string;
      status: string;
      has_menu: boolean;
      has_staff: boolean;
      has_suburb: boolean;
      has_logo: boolean;
      has_banner: boolean;
      has_stamp: boolean;
    }>(sql`
      select r.slug, r.status::text as status, rd.has_menu, rd.has_staff, rd.has_suburb,
             exists (select 1 from restaurant_logo l where l.restaurant_id = r.id) as has_logo,
             exists (select 1 from restaurant_banner b where b.restaurant_id = r.id) as has_banner,
             exists (
               select 1 from stamp_event s where s.restaurant_id = r.id and s.status = 'valid'
             ) as has_stamp
      from restaurant r, restaurant_readiness(r.id) rd
      where r.id = ${restaurantId}
      limit 1
    `);
    const row = result.rows[0];
    if (!row) return null;
    return {
      restaurantId,
      slug: row.slug,
      facts: {
        hasMenu: row.has_menu,
        hasStaff: row.has_staff,
        hasSuburb: row.has_suburb,
        hasPicture: row.has_logo || row.has_banner,
        published: row.status === "active",
        hasStamp: row.has_stamp,
      },
    };
  });
}
