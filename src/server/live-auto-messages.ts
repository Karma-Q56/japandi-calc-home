import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode } from "./db/mode";
import { liveTextSegments } from "@/lib/live-dispatch";
import { SEGMENT_SAMPLE_NAME } from "@/lib/live-campaigns";
import { AUTO_KINDS, autoMessageProblem, withAutoDefaults, type AutoKind, type AutoMessageSettings } from "@/lib/auto-messages";

// Automatic messages for the owner (db/migrations/0046). Demo mode never imports this file.
//
// SECURITY:
// - The restaurant and the caller come from the server session. Owner or manager only.
// - The browser sends the choices and the wording. The server counts the text parts, and
//   save_auto_message checks the caller belongs to the restaurant again.

const databaseUrl = () => {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
};

const canManage = (viewer: Viewer | null): viewer is Viewer & { restaurantId: string } =>
  !!viewer && (viewer.role === "owner" || viewer.role === "manager") && typeof viewer.restaurantId === "string";

type Failure = { ok: false; message: string };

export const PLAN_REQUIRED = "Automatic messages come with Growth and Done for you. Change your plan on the Billing page.";

/** True when the database refused with this exact code (the driver keeps it in the cause chain). */
function refusalIs(error: unknown, code: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
    if (current.message === code) return true;
    current = (current as Error & { cause?: unknown }).cause;
  }
  return false;
}

export async function loadAutoMessages(
  viewer: Viewer | null,
): Promise<{ ok: true; messages: AutoMessageSettings[]; locked: boolean } | Failure> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Only the owner or a manager can see this." };
  const { rows, plan } = await withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (tx) => {
      const restaurant = await tx.execute<{ plan: string }>(sql`select plan from restaurant where id = ${viewer.restaurantId}::uuid`);
      const saved = await tx.execute<{ kind: AutoKind; enabled: boolean; channel: AutoMessageSettings["channel"]; body: string; days: number; remaining: number }>(sql`
        select kind, enabled, channel, body, days, remaining
        from auto_message where restaurant_id = ${viewer.restaurantId}::uuid
      `);
      return { rows: saved.rows, plan: restaurant.rows[0]?.plan ?? "starter" };
    },
  );
  const saved: Partial<Record<AutoKind, AutoMessageSettings>> = {};
  for (const row of rows) {
    if (!(AUTO_KINDS as readonly string[]).includes(row.kind)) continue;
    saved[row.kind] = {
      kind: row.kind,
      enabled: row.enabled,
      channel: row.channel,
      body: row.body,
      days: Number(row.days),
      remaining: Number(row.remaining),
    };
  }
  return { ok: true, messages: withAutoDefaults(saved), locked: plan === "starter" };
}

export async function saveAutoMessage(
  viewer: Viewer | null,
  settings: AutoMessageSettings,
): Promise<{ ok: true; message: string } | Failure> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Only the owner or a manager can change this." };
  const problem = autoMessageProblem(settings);
  if (problem) return { ok: false, message: problem };
  const segments = liveTextSegments(settings.body.trim(), SEGMENT_SAMPLE_NAME);
  if (segments > 10) return { ok: false, message: "The message is too long." };
  try {
    await withContext({ databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false }, async (tx) =>
      tx.execute(sql`
        select save_auto_message(
          ${viewer.restaurantId}::uuid, ${viewer.userId}, ${settings.kind}, ${settings.enabled},
          ${settings.channel}, ${settings.body.trim()}, ${settings.days}::integer,
          ${settings.remaining}::integer, ${segments}::integer
        )
      `),
    );
  } catch (error) {
    if (refusalIs(error, "plan_required")) return { ok: false, message: PLAN_REQUIRED };
    return { ok: false, message: "That was not saved. Try again." };
  }
  return {
    ok: true,
    message: settings.enabled
      ? `${settings.kind === "miss_you" ? "We miss you" : settings.kind === "birthday" ? "Happy birthday" : "Almost at your reward"} is on. It goes out at 10:00 to the guests it fits.`
      : "Saved. This message is off.",
  };
}
