import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode } from "./db/mode";
import { isValidBirthday } from "@/lib/birthday";

// A guest adds their birthday to their own login (db/migrations/0048). Set once.
// The guest comes from the server session; the browser only sends a day and a month.

export async function setMyBirthday(
  viewer: Viewer | null,
  parts: { day: number; month: number },
): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  if (getDataMode() !== "live" || !viewer || viewer.role !== "guest" || !viewer.customerId) {
    return { ok: false, message: "Log in with your guest login first." };
  }
  if (!isValidBirthday(parts)) return { ok: false, message: "That day is not in that month. Check the date." };
  const url = process.env["DATABASE_URL"];
  if (!url) return { ok: false, message: "Your birthday was not saved. Try again." };
  try {
    const result = await withContext({ databaseUrl: url, customerId: viewer.customerId, isOperator: false }, async (tx) =>
      tx.execute<{ outcome: string }>(sql`
        select set_my_birthday(${viewer.customerId}::uuid, ${parts.month}::integer, ${parts.day}::integer) as outcome
      `),
    );
    const outcome = result.rows[0]?.outcome;
    if (outcome === "already_set") {
      return { ok: false, message: "Your birthday is already saved. To change it, ask the restaurant to contact us." };
    }
    return { ok: true, message: "Saved. Look out for a birthday treat." };
  } catch {
    return { ok: false, message: "Your birthday was not saved. Try again." };
  }
}

/** Whether the signed-in guest has already given their birthday. */
export async function hasMyBirthday(viewer: Viewer | null): Promise<boolean> {
  if (getDataMode() !== "live" || !viewer || viewer.role !== "guest" || !viewer.customerId) return false;
  const url = process.env["DATABASE_URL"];
  if (!url) return false;
  const rows = await withContext({ databaseUrl: url, customerId: viewer.customerId, isOperator: false }, async (tx) =>
    tx.execute<{ has: boolean }>(sql`select birthday is not null as has from customer where id = ${viewer.customerId}::uuid`),
  );
  return rows.rows[0]?.has === true;
}
