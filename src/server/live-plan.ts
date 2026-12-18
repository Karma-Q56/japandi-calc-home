import { sql } from "drizzle-orm";
import type { DatabaseTransaction } from "./db";
import { planRules, type PlanRules } from "@/config/plan-rules";

// What each plan includes, checked on the server when an owner switches something on.
// The database keeps its tier names: starter is Starter, managed is Growth, partner is Done for you.
// Moving down to Starter switches these off in the database (db/migrations/0047).

/** The plain refusal when a Starter restaurant tries to switch on a Growth feature. */
export function growthOnly(feature: string): string {
  return `${feature} come with Growth and Done for you. Change your plan on the Billing page.`;
}

/** The restaurant's plan name from the database ("free" when it cannot be read). */
export async function restaurantPlanIn(transaction: DatabaseTransaction, restaurantId: string): Promise<string> {
  const rows = await transaction.execute<{ plan: string }>(sql`select plan::text as plan from restaurant where id = ${restaurantId}::uuid`);
  return rows.rows[0]?.plan ?? "free";
}

/** True when the restaurant's plan does not include the Growth tools (Free and Starter). */
export async function onStarter(transaction: DatabaseTransaction, restaurantId: string): Promise<boolean> {
  return !planRules(await restaurantPlanIn(transaction, restaurantId)).growthTools;
}

/** Campaign audiences Starter may use: everyone, and guests you have not seen in a while. */
export const STARTER_AUDIENCES: readonly string[] = ["everyone", "lapsed30"];

/** The restaurant's plan and what it includes, in its own short read (for checks before a save). */
export async function restaurantRules(restaurantId: string | null): Promise<{ plan: string; rules: PlanRules }> {
  if (!restaurantId) return { plan: "free", rules: planRules("free") };
  const { withContext } = await import("./db");
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  const plan = await withContext({ databaseUrl: url, restaurantId, isOperator: false }, (tx) => restaurantPlanIn(tx, restaurantId));
  return { plan, rules: planRules(plan) };
}

/** True when the restaurant's plan does not include the Growth tools, in its own short read. */
export async function restaurantOnStarter(restaurantId: string | null): Promise<boolean> {
  return !(await restaurantRules(restaurantId)).rules.growthTools;
}

/** Guests against the plan's guest limit, or null when the plan has no limit. */
export async function loadGuestCap(restaurantId: string): Promise<{ plan: string; guests: number; limit: number } | null> {
  const { withContext } = await import("./db");
  const url = process.env["DATABASE_URL"];
  if (!url) return null;
  return withContext({ databaseUrl: url, restaurantId, isOperator: false }, async (tx) => {
    const rules = planRules(await restaurantPlanIn(tx, restaurantId));
    if (rules.guests === null) return null;
    const rows = await tx.execute<{ n: number }>(
      sql`select count(*)::int as n from membership where restaurant_id = ${restaurantId}::uuid`,
    );
    return { plan: rules.name, guests: Number(rows.rows[0]?.n ?? 0), limit: rules.guests };
  });
}
