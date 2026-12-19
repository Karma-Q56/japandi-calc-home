import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode } from "./db/mode";
import { validateWelcomeTreat } from "@/lib/welcome-treat";

// The owner or manager names the welcome treat a new guest gets once their number is confirmed
// (db/migrations/0054). Empty means no treat.

export async function saveWelcomeTreat(
  viewer: Viewer | null,
  input: string,
): Promise<{ ok: true; treat: string | null; message: string } | { ok: false; message: string }> {
  if (
    getDataMode() !== "live" ||
    !viewer ||
    (viewer.role !== "owner" && viewer.role !== "manager") ||
    !viewer.restaurantId
  ) {
    return { ok: false, message: "Only this restaurant can change its welcome treat." };
  }
  const valid = validateWelcomeTreat(input);
  if (!valid.ok) return { ok: false, message: valid.message };
  const url = process.env["DATABASE_URL"];
  if (!url) return { ok: false, message: "The welcome treat was not saved. Try again." };
  const restaurantId = viewer.restaurantId;
  try {
    await withContext({ databaseUrl: url, restaurantId, isOperator: false }, async (tx) => {
      await tx.execute(sql`
        update restaurant set welcome_treat = ${valid.treat}, updated_at = now() where id = ${restaurantId}
      `);
      await tx.execute(sql`
        insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
        values ('owner', ${viewer.userId}, ${restaurantId}, 'welcome_treat_updated', 'restaurant', ${restaurantId},
                ${JSON.stringify({ treat: valid.treat })}::jsonb)
      `);
    });
  } catch {
    return { ok: false, message: "The welcome treat was not saved. Try again." };
  }
  return {
    ok: true,
    treat: valid.treat,
    message: valid.treat
      ? "Saved. New guests get this once they confirm their number."
      : "Saved. There is no welcome treat now.",
  };
}
