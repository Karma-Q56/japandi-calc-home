import { sql } from "drizzle-orm";
import type { Theme } from "@/data/types";
import { DEFAULT_THEME } from "@/lib/live-page";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";

// Live: what the printed QR signs need to know about the signed-in restaurant.
// The restaurant comes from the server session; row security limits the read to it.

export type QrSignRestaurant = {
  name: string;
  slug: string;
  published: boolean;
  stampsRequired: number;
  rewardDescription: string;
  theme: Theme;
};

const databaseUrl = () => {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
};

export async function loadQrSign(viewer: Viewer | null): Promise<QrSignRestaurant | null> {
  if (!viewer || (viewer.role !== "owner" && viewer.role !== "manager") || !viewer.restaurantId) return null;
  const restaurantId = viewer.restaurantId;
  return withContext({ databaseUrl: databaseUrl(), restaurantId, isOperator: false }, async (transaction) => {
    const result = await transaction.execute<{
      name: string;
      slug: string;
      status: string;
      stamps_required: number;
      reward_description: string;
      theme: Record<string, unknown> | null;
    }>(sql`
      select name, slug, status::text as status, stamps_required, reward_description, theme
      from restaurant where id = ${restaurantId} limit 1
    `);
    const row = result.rows[0];
    if (!row) return null;
    return {
      name: row.name,
      slug: row.slug,
      published: row.status === "active",
      stampsRequired: Number(row.stamps_required),
      rewardDescription: row.reward_description,
      theme: { ...DEFAULT_THEME, ...((row.theme ?? {}) as Partial<Theme>) },
    };
  });
}
