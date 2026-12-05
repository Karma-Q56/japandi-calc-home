import { sql } from "drizzle-orm";
import type { DatabaseTransaction } from "./db";

// What each plan includes, checked on the server when an owner switches something on.
// The database keeps its tier names: starter is Starter, managed is Growth, partner is Done for you.
// Moving down to Starter switches these off in the database (db/migrations/0047).

/** The plain refusal when a Starter restaurant tries to switch on a Growth feature. */
export function growthOnly(feature: string): string {
  return `${feature} come with Growth and Done for you. Change your plan on the Billing page.`;
}

/** True when the restaurant is on Starter. */
export async function onStarter(transaction: DatabaseTransaction, restaurantId: string): Promise<boolean> {
  const rows = await transaction.execute<{ plan: string }>(sql`select plan from restaurant where id = ${restaurantId}::uuid`);
  return (rows.rows[0]?.plan ?? "starter") === "starter";
}

/** Campaign audiences Starter may use: everyone, and guests you have not seen in a while. */
export const STARTER_AUDIENCES: readonly string[] = ["everyone", "lapsed30"];

/** True when the restaurant is on Starter, in its own short read (for checks before a save). */
export async function restaurantOnStarter(restaurantId: string | null): Promise<boolean> {
  if (!restaurantId) return true;
  const { withContext } = await import("./db");
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return withContext({ databaseUrl: url, restaurantId, isOperator: false }, (tx) => onStarter(tx, restaurantId));
}
