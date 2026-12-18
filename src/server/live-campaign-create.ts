import type { MessageTopic } from "@/config/message-topics";
import { STARTER_AUDIENCES, growthOnly, restaurantRules } from "./live-plan";
import { lockedMessage } from "@/config/plan-rules";
import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode } from "./db/mode";
import { liveTextSegments } from "@/lib/live-dispatch";
import {
  CODE_PATTERN,
  LIVE_CHANNELS,
  MESSAGE_MAX,
  SEGMENT_SAMPLE_NAME,
  type AudienceType,
  type LiveChannel,
  type ReachCounts,
} from "@/lib/live-campaigns";

// Live campaign create (phase D15). Demo mode never imports this file.
//
// SECURITY:
// - The restaurant and the caller come from the server session. Owner or manager only.
// - The browser sends the wording, audience, code, schedule and segment count. The server
//   counts the recipients and prices the campaign, so the browser never sets a cost or balance.
// - create_campaign (SQL) reserves the cost once in the credit ledger, under a fixed reference.

const databaseUrl = () => {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
};

const canManage = (viewer: Viewer | null): viewer is Viewer & { restaurantId: string } =>
  !!viewer &&
  (viewer.role === "owner" || viewer.role === "manager") &&
  typeof viewer.restaurantId === "string";

/** Who gets it. `topic` is the kind of message, so each guest's choices apply. */
export type CampaignAudience = LiveAudienceRule & { topic?: MessageTopic };

type LiveAudienceRule =
  | { type: "everyone" }
  | { type: "new"; days: number }
  | { type: "lapsed30"; days: number }
  | { type: "close_to_reward"; remaining: number }
  | { type: "weekday"; weekday: number }
  | { type: "birthday_month"; month: number }
  | { type: "saved_list"; listId: string };

export type CreateCampaignInput = {
  name: string;
  body: string;
  code: string;
  audience: CampaignAudience;
  scheduledAt: string;
  segments: number;
  /** Defaults to SMS when left out. */
  channel?: LiveChannel | undefined;
};

export type Outcome<T = Record<string, never>> = ({ ok: true } & T) | { ok: false; message: string };

const REFUSALS: Record<string, string> = {
  not_enough_credit: "There is not enough credit for this campaign. Add a top-up first.",
  billing_paused:
    "Campaigns are paused until your monthly payment or overdue invoice is sorted out. Your till and loyalty card still work.",
  duplicate_code: "That campaign code is already used. Pick another.",
  time_in_past: "Pick a time in the future.",
  invalid_message: "The message must be between 1 and 600 characters.",
  invalid_code: "The code must be 3 to 12 letters or numbers.",
  invalid_segments: "The message length could not be checked. Try again.",
  invalid_channel: "Pick push, text, or both.",
  not_allowed: "Only the owner or a manager can create a campaign.",
};

/**
 * Read a refusal code from the cause chain by exact match. The driver wraps the database error,
 * so the database's own message is in `cause`; `error.message` holds the query text and is never read.
 */
function campaignRefusal(error: unknown): string | null {
  let current: unknown = (error as Error & { cause?: unknown })?.cause;
  for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
    if ((current as Error & { code?: string }).code === "23505") return "duplicate_code";
    if (Object.prototype.hasOwnProperty.call(REFUSALS, current.message)) return current.message;
    current = (current as Error & { cause?: unknown }).cause;
  }
  return null;
}

export const CAMPAIGN_NAME_MAX = 120;

/**
 * Guests an audience reaches on each channel, counted on the server with the same rules as the send.
 * Goes through count_campaign_recipients, which only counts the caller's own restaurant.
 */
export async function countCampaignRecipients(
  viewer: Viewer,
  audience: CampaignAudience,
): Promise<Outcome<{ recipients: number; counts: ReachCounts }>> {
  if (getDataMode() !== "live" || !canManage(viewer)) {
    return { ok: false, message: "Only the owner or a manager can see this." };
  }
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (transaction) => {
      const row = await transaction.execute<{ sms_count: number; push_count: number; either_count: number }>(sql`
        select sms_count, push_count, either_count
        from count_campaign_recipients(${viewer.restaurantId}::uuid, ${JSON.stringify(audience)}::jsonb)
      `);
      const counts: ReachCounts = {
        sms: Number(row.rows[0]?.sms_count ?? 0),
        push: Number(row.rows[0]?.push_count ?? 0),
        either: Number(row.rows[0]?.either_count ?? 0),
      };
      // `recipients` stays for older callers: the guests a text campaign reaches.
      return { ok: true as const, recipients: counts.sms, counts };
    },
  );
}

/** Create a scheduled campaign and reserve its estimated cost. */
export async function createLiveCampaign(
  viewer: Viewer,
  input: CreateCampaignInput,
): Promise<Outcome<{ campaignId: string }>> {
  if (getDataMode() !== "live" || !canManage(viewer)) {
    return { ok: false, message: REFUSALS["not_allowed"]! };
  }
  const name = input.name.trim();
  const body = input.body.trim();
  const code = input.code.trim().toUpperCase();
  if (name.length === 0 || name.length > CAMPAIGN_NAME_MAX) return { ok: false, message: "Give the campaign a name." };
  if (body.length === 0 || body.length > MESSAGE_MAX) return { ok: false, message: REFUSALS["invalid_message"]! };
  if (!CODE_PATTERN.test(code)) return { ok: false, message: REFUSALS["invalid_code"]! };
  const scheduled = new Date(input.scheduledAt);
  if (Number.isNaN(scheduled.getTime())) return { ok: false, message: "Pick a valid time." };
  if (!Number.isInteger(input.segments) || input.segments < 1 || input.segments > 20) {
    return { ok: false, message: REFUSALS["invalid_segments"]! };
  }
  // The credit held is never below what the text really needs (name filled in, STOP line added),
  // whatever the browser sent.
  const segments = Math.max(input.segments, liveTextSegments(body, SEGMENT_SAMPLE_NAME));
  const channel: LiveChannel = input.channel ?? "sms";
  if (!LIVE_CHANNELS.includes(channel)) return { ok: false, message: REFUSALS["invalid_channel"]! };
  const audience = input.audience as { type: AudienceType };
  if (!audience || typeof audience.type !== "string") return { ok: false, message: "Pick a valid audience." };
  // What the plan allows: texts from Growth up, phone alerts from Starter up, every group from Growth up.
  const { rules } = await restaurantRules(viewer.restaurantId);
  if (channel !== "push" && !rules.sms) {
    return { ok: false, message: lockedMessage("Offers by text", (plan) => plan.sms) };
  }
  if (channel !== "sms" && !rules.push) {
    return { ok: false, message: lockedMessage("Offers as phone alerts", (plan) => plan.push) };
  }
  if (!STARTER_AUDIENCES.includes(audience.type) && !rules.growthTools) {
    return { ok: false, message: growthOnly("Offers to new guests, guests close to a reward, birthday months and your own lists") };
  }

  try {
    const campaignId = await withContext(
      { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
      async (transaction) => {
        const row = await transaction.execute<{ id: string }>(sql`
          select create_campaign(
            ${viewer.restaurantId}::uuid,
            ${viewer.userId}::text,
            ${name},
            ${body},
            ${JSON.stringify(input.audience)}::jsonb,
            ${code},
            ${scheduled.toISOString()}::timestamptz,
            ${segments}::integer,
            ${channel}::text
          ) as id
        `);
        const id = row.rows[0]?.id ?? null;
        // Made by reTable's team inside the account: it waits for the owner's OK before it sends.
        if (id && viewer.support) {
          await transaction.execute(sql`
            update campaign set status = 'pending_approval', requires_approval = true
            where id = ${id} and restaurant_id = ${viewer.restaurantId}
          `);
        }
        return id;
      },
    );
    return campaignId ? { ok: true, campaignId } : { ok: false, message: "The campaign was not saved." };
  } catch (error) {
    const refusal = campaignRefusal(error);
    return { ok: false, message: (refusal && REFUSALS[refusal]) || "The campaign was not saved. Try again." };
  }
}
