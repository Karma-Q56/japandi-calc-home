import { sql } from "drizzle-orm";
import { growthOnly, restaurantOnStarter } from "./live-plan";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode } from "./db/mode";

// Live saved lists (phase D15). Demo mode never imports this file.
//
// SECURITY:
// - The restaurant comes from the server session. Owner or manager only.
// - Every read and write is limited to the caller's restaurant (and row security applies).
// - A list holds membership ids from this restaurant only; the server checks each one.

const databaseUrl = () => {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
};

const canManage = (viewer: Viewer | null): viewer is Viewer & { restaurantId: string } =>
  !!viewer &&
  (viewer.role === "owner" || viewer.role === "manager") &&
  typeof viewer.restaurantId === "string";

export const LIST_NAME_MAX = 80;
export const LIST_MEMBERS_MAX = 2000;

export type LiveList = {
  id: string;
  name: string;
  guestCount: number;
  updatedAt: string;
};

export type Outcome = { ok: true } | { ok: false; message: string };
export type OutcomeWith<T> = ({ ok: true } & T) | { ok: false; message: string };

const cleanName = (name: string): string | null => {
  const trimmed = name.trim();
  return trimmed.length === 0 || trimmed.length > LIST_NAME_MAX ? null : trimmed;
};

/** The restaurant's saved lists with how many guests each holds. */
export async function listSavedLists(viewer: Viewer): Promise<LiveList[] | null> {
  if (getDataMode() !== "live" || !canManage(viewer)) return null;
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      const rows = await transaction.execute<{
        id: string;
        name: string;
        guest_count: number;
        updated_at: Date | string;
      }>(sql`
        select id, name, jsonb_array_length(membership_ids)::int as guest_count, updated_at
        from saved_list
        where restaurant_id = ${viewer.restaurantId}
        order by updated_at desc
        limit 200
      `);
      return rows.rows.map((row) => ({
        id: row.id,
        name: row.name,
        guestCount: Number(row.guest_count),
        updatedAt: new Date(row.updated_at).toISOString(),
      }));
    },
  );
}

/** Create a list from guests at this restaurant. Ids that are not its guests are dropped. */
export async function createSavedList(
  viewer: Viewer,
  name: string,
  membershipIds: string[],
): Promise<OutcomeWith<{ id: string }>> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Not allowed." };
  const cleaned = cleanName(name);
  if (!cleaned) return { ok: false, message: "Give the list a name of up to 80 characters." };
  if (membershipIds.length > LIST_MEMBERS_MAX) return { ok: false, message: "That list is too long." };
  if (await restaurantOnStarter(viewer.restaurantId)) return { ok: false, message: growthOnly("Your own guest lists") };
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      const row = await transaction.execute<{ id: string }>(sql`
        insert into saved_list (restaurant_id, name, membership_ids)
        select ${viewer.restaurantId}::uuid, ${cleaned}, coalesce(jsonb_agg(m.id::text), '[]'::jsonb)
        from membership m
        where m.restaurant_id = ${viewer.restaurantId}::uuid
          and m.id::text in (
            select jsonb_array_elements_text(${JSON.stringify(membershipIds)}::text::jsonb)
          )
        returning id
      `);
      const id = row.rows[0]?.id;
      return id ? { ok: true as const, id } : { ok: false as const, message: "The list was not saved." };
    },
  );
}

/** Add guests to a list. Guests already on it are not added twice. */
export async function addToSavedList(
  viewer: Viewer,
  id: string,
  membershipIds: string[],
): Promise<OutcomeWith<{ name: string; guestCount: number }>> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Not allowed." };
  if (membershipIds.length > LIST_MEMBERS_MAX) return { ok: false, message: "That list is too long." };
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      // Only this restaurant's guests can be on the list, old ones and new ones.
      const row = await transaction.execute<{ name: string; guest_count: number }>(sql`
        with wanted as (
          select coalesce(jsonb_agg(m.id::text), '[]'::jsonb) as ids
          from membership m, saved_list l
          where l.id = ${id}::uuid
            and l.restaurant_id = ${viewer.restaurantId}::uuid
            and m.restaurant_id = ${viewer.restaurantId}::uuid
            and (
              l.membership_ids ? m.id::text
              or m.id::text in (
                select jsonb_array_elements_text(${JSON.stringify(membershipIds)}::text::jsonb)
              )
            )
        )
        update saved_list set membership_ids = wanted.ids, updated_at = now()
        from wanted
        where saved_list.id = ${id}::uuid
          and saved_list.restaurant_id = ${viewer.restaurantId}::uuid
          and jsonb_array_length(wanted.ids) <= ${LIST_MEMBERS_MAX}
        returning saved_list.name, jsonb_array_length(saved_list.membership_ids)::int as guest_count
      `);
      const saved = row.rows[0];
      return saved
        ? { ok: true as const, name: saved.name, guestCount: Number(saved.guest_count) }
        : { ok: false as const, message: "That list was not found, or it would be too long." };
    },
  );
}

/** Rename a list. */
export async function renameSavedList(viewer: Viewer, id: string, name: string): Promise<Outcome> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Not allowed." };
  const cleaned = cleanName(name);
  if (!cleaned) return { ok: false, message: "Give the list a name of up to 80 characters." };
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      const row = await transaction.execute<{ id: string }>(sql`
        update saved_list set name = ${cleaned}, updated_at = now()
        where id = ${id}::uuid and restaurant_id = ${viewer.restaurantId}::uuid
        returning id
      `);
      return row.rows[0] ? { ok: true as const } : { ok: false as const, message: "That list was not found." };
    },
  );
}

/** Delete a list. Removes only the list, never the guests or their consent. */
export async function deleteSavedList(viewer: Viewer, id: string): Promise<Outcome> {
  if (getDataMode() !== "live" || !canManage(viewer)) return { ok: false, message: "Not allowed." };
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      const row = await transaction.execute<{ id: string }>(sql`
        delete from saved_list
        where id = ${id}::uuid and restaurant_id = ${viewer.restaurantId}::uuid
        returning id
      `);
      return row.rows[0] ? { ok: true as const } : { ok: false as const, message: "That list was not found." };
    },
  );
}
