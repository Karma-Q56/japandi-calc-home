import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode } from "./db/mode";
import { liveTextSegments } from "@/lib/live-dispatch";
import { SEGMENT_SAMPLE_NAME } from "@/lib/live-campaigns";
import { AUTO_KINDS, autoMessageProblem, type AutoKind, type AutoMessageSettings } from "@/lib/auto-messages";

// Automatic messages for the owner (db/migrations/0046 and 0049). Demo mode never imports this file.
//
// SECURITY:
// - The restaurant and the caller come from the server session. Owner or manager only.
// - The browser sends the choices and the wording. The server counts the text parts, and
//   save_auto_message checks the caller, the plan and the running limit again.

const databaseUrl = () => {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
};

const canManage = (viewer: Viewer | null): viewer is Viewer & { restaurantId: string } =>
  !!viewer && (viewer.role === "owner" || viewer.role === "manager") && typeof viewer.restaurantId === "string";

type Failure = { ok: false; message: string };

export const PLAN_REQUIRED = "Automatic messages come with Growth and Done for you. Change your plan on the Billing page.";
export const limitReached = (allowed: number) =>
  `Your plan runs ${allowed} automatic message${allowed === 1 ? "" : "s"} at once. Switch one off first, or move to Done for you for 10.`;

/** True when the database refused with this exact code (the driver keeps it in the cause chain). */
function refusalIs(error: unknown, code: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
    if (current.message === code) return true;
    current = (current as Error & { cause?: unknown }).cause;
  }
  return false;
}

export interface AutoMessagesView {
  ok: true;
  messages: AutoMessageSettings[];
  /** How many may run at once on this plan (0 on Starter). */
  allowed: number;
}

export async function loadAutoMessages(viewer: Viewer | null): Promise<AutoMessagesView | Failure> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Only the owner or a manager can see this." };
  return withContext({ databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false }, async (tx) => {
    const limit = await tx.execute<{ allowed: number }>(sql`
      select coalesce(pl.max_auto_messages, 0) as allowed
      from restaurant r left join plan_limit pl on pl.plan = r.plan where r.id = ${viewer.restaurantId}::uuid
    `);
    const rows = await tx.execute<{
      id: string;
      name: string;
      kind: AutoKind;
      enabled: boolean;
      channel: AutoMessageSettings["channel"];
      body: string;
      days: number;
      remaining: number;
    }>(sql`
      select id::text, name, kind, enabled, channel, body, days, remaining
      from auto_message where restaurant_id = ${viewer.restaurantId}::uuid
      order by created_at, id
    `);
    return {
      ok: true as const,
      allowed: Number(limit.rows[0]?.allowed ?? 0),
      messages: rows.rows
        .filter((row) => (AUTO_KINDS as readonly string[]).includes(row.kind))
        .map((row) => ({ ...row, days: Number(row.days), remaining: Number(row.remaining) })),
    };
  });
}

export async function saveAutoMessage(
  viewer: Viewer | null,
  settings: AutoMessageSettings,
): Promise<{ ok: true; id: string; message: string } | Failure> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Only the owner or a manager can change this." };
  const problem = autoMessageProblem(settings);
  if (problem) return { ok: false, message: problem };
  const segments = liveTextSegments(settings.body.trim(), SEGMENT_SAMPLE_NAME);
  if (segments > 10) return { ok: false, message: "The message is too long." };
  try {
    const id = await withContext({ databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false }, async (tx) => {
      const saved = await tx.execute<{ id: string }>(sql`
        select save_auto_message(
          ${viewer.restaurantId}::uuid, ${viewer.userId}, ${settings.id}::uuid, ${settings.name.trim()}, ${settings.kind},
          ${settings.enabled}, ${settings.channel}, ${settings.body.trim()}, ${settings.days}::integer,
          ${settings.remaining}::integer, ${segments}::integer
        )::text as id
      `);
      return saved.rows[0]?.id ?? "";
    });
    return {
      ok: true,
      id,
      message: settings.enabled ? `${settings.name.trim()} is on. It goes out at 10:00 to the guests it fits.` : "Saved. This message is off.",
    };
  } catch (error) {
    if (refusalIs(error, "plan_required")) return { ok: false, message: PLAN_REQUIRED };
    if (refusalIs(error, "auto_limit")) {
      const view = await loadAutoMessages(viewer).catch(() => null);
      return { ok: false, message: limitReached(view && view.ok ? view.allowed : 3) };
    }
    return { ok: false, message: "That was not saved. Try again." };
  }
}

export async function deleteAutoMessage(viewer: Viewer | null, id: string): Promise<{ ok: true } | Failure> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Only the owner or a manager can change this." };
  try {
    await withContext({ databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false }, async (tx) =>
      tx.execute(sql`select delete_auto_message(${viewer.restaurantId}::uuid, ${viewer.userId}, ${id}::uuid)`),
    );
    return { ok: true };
  } catch {
    return { ok: false, message: "That was not deleted. Try again." };
  }
}
