import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode, requireDatabaseUrl } from "./db/mode";
import { guardWrite, opsRefusalCode, restaurantMessageForRefusal } from "./live-ops-restaurants";
import { createBulkSmsFromEnv } from "./sms";
import { planBilling } from "@/config/plans";
import { sitePlans } from "@/data/pricing";
import { healthFlags, healthScore, type HealthFlag } from "@/lib/ops-health";

// reTable's console, part two (db/migrations/0050): the home page numbers, the health of every
// restaurant, what one restaurant has been doing, and working inside a restaurant's account.
//
// SECURITY:
// - Only a viewer whose role is 'operator' (from the server session) may read these or start
//   support. The database functions check the operator again.
// - Nothing here returns guest names or phone numbers.

type Failure = { ok: false; message: string };

function refuse(viewer: Viewer | null): Failure | null {
  if (!viewer || viewer.role !== "operator") return { ok: false, message: "Only reTable's team can see this." };
  if (getDataMode() !== "live") return { ok: false, message: "The console's live numbers need the live app." };
  return null;
}

async function asOperator<T>(work: Parameters<typeof withContext<T>>[1]): Promise<T> {
  return withContext({ databaseUrl: requireDatabaseUrl(), isOperator: true }, work);
}

/** The monthly price of each database plan, from the website's plan cards. Custom has none. */
export const PLAN_MONTHLY_CENTS: Record<string, number | null> = {
  free: 0,
  starter: planBilling["Starter"]?.monthlyCents ?? null,
  managed: planBilling["Growth"]?.monthlyCents ?? null,
  partner: (sitePlans.find((plan) => plan.name === "Done for you")?.price ?? 0) * 100 || null,
  custom: null,
};

export interface PlatformOverview {
  ok: true;
  restaurantsByStatus: Record<string, number>;
  activeByPlan: Record<string, number>;
  payingByPlan: Record<string, number>;
  /** What paying restaurants' plans add up to each month. Custom plans are not counted. */
  planIncomeCents: number;
  newRestaurants30: number;
  received30Cents: number;
  receivedPrev30Cents: number;
  pastDue: number;
  pendingTopups: number;
  openInvoices: number;
  openInvoicesCents: number;
  guests: number;
  newGuests30: number;
  newGuestsPrev30: number;
  visits30: number;
  visitsPrev30: number;
  rewardsRedeemed30: number;
  campaignsSent30: number;
  autoRunning: number;
  messages30: { pushSent: number; smsSent: number; failed: number; skipped: number };
  smsParts30: number;
  smsCharged30Cents: number;
  failed7: number;
  attempted7: number;
  awaitingApproval: number;
  openSupport: number;
  /** BulkSMS credit left on reTable's own account, or null when it could not be read. */
  bulkSmsCredits: number | null;
  /** How many restaurants have a flag, and how many are urgent. */
  needingAttention: number;
  urgent: number;
  /** The restaurants that most need help, most urgent first (at most 8). */
  attention: RestaurantHealthRow[];
}

type OverviewJson = {
  restaurants_by_status: Record<string, number>;
  active_by_plan: Record<string, number>;
  paying_by_plan: Record<string, number>;
  new_restaurants_30: number;
  received_30_cents: number | string;
  received_prev_30_cents: number | string;
  past_due: number;
  pending_topups: number;
  open_invoices: number;
  open_invoices_cents: number | string;
  guests: number;
  new_guests_30: number;
  new_guests_prev_30: number;
  visits_30: number;
  visits_prev_30: number;
  rewards_redeemed_30: number;
  campaigns_sent_30: number;
  auto_running: number;
  messages_30: Record<string, number>;
  sms_parts_30: number;
  sms_charged_30_cents: number | string;
  failed_7: number;
  attempted_7: number;
  awaiting_approval: number;
  open_support: number;
};

async function bulkSmsCredits(): Promise<number | null> {
  try {
    return await createBulkSmsFromEnv(process.env).creditBalance();
  } catch {
    return null;
  }
}

export async function loadPlatformOverview(viewer: Viewer | null, now = new Date()): Promise<PlatformOverview | Failure> {
  const refused = refuse(viewer);
  if (refused) return refused;
  try {
    const [json, health, credits] = await Promise.all([
      asOperator(async (tx) => {
        const rows = await tx.execute<{ overview: OverviewJson }>(
          sql`select operator_platform_overview(${viewer!.userId}, ${now.toISOString()}::timestamptz) as overview`,
        );
        return rows.rows[0]!.overview;
      }),
      loadRestaurantHealth(viewer, now),
      bulkSmsCredits(),
    ]);
    const messages = json.messages_30 ?? {};
    const sum = (filter: (key: string) => boolean) =>
      Object.entries(messages).reduce((total, [key, n]) => (filter(key) ? total + Number(n) : total), 0);
    const flagged = health.ok ? health.rows.filter((row) => row.flags.length > 0) : [];
    return {
      ok: true,
      restaurantsByStatus: json.restaurants_by_status ?? {},
      activeByPlan: json.active_by_plan ?? {},
      payingByPlan: json.paying_by_plan ?? {},
      planIncomeCents: Object.entries(json.paying_by_plan ?? {}).reduce(
        (total, [plan, n]) => total + (PLAN_MONTHLY_CENTS[plan] ?? 0) * Number(n),
        0,
      ),
      newRestaurants30: Number(json.new_restaurants_30),
      received30Cents: Number(json.received_30_cents),
      receivedPrev30Cents: Number(json.received_prev_30_cents),
      pastDue: Number(json.past_due),
      pendingTopups: Number(json.pending_topups),
      openInvoices: Number(json.open_invoices),
      openInvoicesCents: Number(json.open_invoices_cents),
      guests: Number(json.guests),
      newGuests30: Number(json.new_guests_30),
      newGuestsPrev30: Number(json.new_guests_prev_30),
      visits30: Number(json.visits_30),
      visitsPrev30: Number(json.visits_prev_30),
      rewardsRedeemed30: Number(json.rewards_redeemed_30),
      campaignsSent30: Number(json.campaigns_sent_30),
      autoRunning: Number(json.auto_running),
      messages30: {
        pushSent: sum((key) => key === "push:sent" || key === "push:delivered"),
        smsSent: sum((key) => key === "sms:sent" || key === "sms:delivered"),
        failed: sum((key) => key.endsWith(":failed")),
        skipped: sum((key) => key.endsWith(":skipped")),
      },
      smsParts30: Number(json.sms_parts_30),
      smsCharged30Cents: Number(json.sms_charged_30_cents),
      failed7: Number(json.failed_7),
      attempted7: Number(json.attempted_7),
      awaitingApproval: Number(json.awaiting_approval),
      openSupport: Number(json.open_support),
      bulkSmsCredits: credits,
      needingAttention: flagged.length,
      urgent: flagged.filter((row) => row.flags.some((flag) => flag.weight === 2)).length,
      attention: flagged.slice(0, 8),
    };
  } catch (error) {
    return { ok: false, message: restaurantMessageForRefusal(opsRefusalCode(error)) };
  }
}

export interface RestaurantHealthRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan: string;
  createdAt: string;
  guests: number;
  newGuests30: number;
  visits30: number;
  visitsPrev30: number;
  lastVisitAt: string | null;
  campaigns30: number;
  autoRunning: number;
  creditCents: number;
  subscriptionState: string | null;
  billingPaused: boolean;
  ownerEmail: string | null;
  ownerLastSignIn: string | null;
  lastActivityAt: string | null;
  flags: HealthFlag[];
  score: number;
}

type HealthSqlRow = {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan: string;
  created_at: string | Date;
  guests: number;
  new_guests_30: number;
  visits_30: number;
  visits_prev_30: number;
  last_visit_at: string | Date | null;
  campaigns_30: number;
  auto_running: number;
  sms_automations: number;
  credit_cents: number | string;
  subscription_state: string | null;
  billing_paused: boolean;
  owner_email: string | null;
  owner_last_sign_in: string | Date | null;
  last_activity_at: string | Date | null;
};

const iso = (value: string | Date | null): string | null => (value === null ? null : new Date(value).toISOString());

export async function loadRestaurantHealth(
  viewer: Viewer | null,
  now = new Date(),
): Promise<{ ok: true; rows: RestaurantHealthRow[] } | Failure> {
  const refused = refuse(viewer);
  if (refused) return refused;
  try {
    const rows = await asOperator(async (tx) => {
      const result = await tx.execute<HealthSqlRow>(
        sql`select * from operator_restaurant_health(${viewer!.userId}, ${now.toISOString()}::timestamptz)`,
      );
      return result.rows;
    });
    return {
      ok: true,
      rows: rows
        .map((row) => {
          const base = {
            id: row.id,
            name: row.name,
            slug: row.slug,
            status: row.status,
            plan: row.plan,
            createdAt: iso(row.created_at)!,
            guests: Number(row.guests),
            newGuests30: Number(row.new_guests_30),
            visits30: Number(row.visits_30),
            visitsPrev30: Number(row.visits_prev_30),
            lastVisitAt: iso(row.last_visit_at),
            campaigns30: Number(row.campaigns_30),
            autoRunning: Number(row.auto_running),
            creditCents: Number(row.credit_cents),
            subscriptionState: row.subscription_state,
            billingPaused: row.billing_paused === true,
            ownerEmail: row.owner_email,
            ownerLastSignIn: iso(row.owner_last_sign_in),
            lastActivityAt: iso(row.last_activity_at),
          };
          const flags = healthFlags({ ...base, smsAutomations: Number(row.sms_automations) }, now.getTime());
          return { ...base, flags, score: healthScore(flags) };
        })
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)),
    };
  } catch (error) {
    return { ok: false, message: restaurantMessageForRefusal(opsRefusalCode(error)) };
  }
}

export interface RestaurantActivity {
  ok: true;
  weeklyVisits: { weekStart: string; visits: number }[];
  campaigns: {
    id: string;
    name: string;
    status: string;
    channel: string;
    when: string;
    automatic: boolean;
    reached: number;
    cameBack: number;
    costCents: number;
  }[];
  autoMessages: { name: string; kind: string; enabled: boolean; channel: string }[];
  specialsActive: number;
  menuItems: number;
  staff: number;
  rewardsRedeemed30: number;
  signIns: { email: string; role: string; lastSignIn: string | null }[];
  activity: { action: string; actorType: string; at: string; meta: Record<string, string | number | boolean> }[];
}

type Plain = string | number | boolean;

/** Keeps only plain values from a log entry's details, so nested data never reaches the page. */
function plainMeta(meta: Record<string, unknown> | null): Record<string, Plain> {
  const out: Record<string, Plain> = {};
  for (const [key, value] of Object.entries(meta ?? {})) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") out[key] = value;
  }
  return out;
}

type ActivityJson = {
  weekly_visits: { week_start: string; visits: number }[] | null;
  campaigns: {
    id: string;
    name: string;
    status: string;
    channel: string;
    when_at: string;
    automatic: boolean;
    reached: number;
    came_back: number;
    actual_cost_cents: number;
  }[];
  auto_messages: { name: string; kind: string; enabled: boolean; channel: string }[];
  specials_active: number;
  menu_items: number;
  staff: number;
  rewards_redeemed_30: number;
  sign_ins: { email: string; role: string; last_sign_in: string | null }[];
  activity: { action: string; actor_type: string; created_at: string; meta: Record<string, unknown> | null }[];
};

export async function loadRestaurantActivity(
  viewer: Viewer | null,
  restaurantId: string,
  now = new Date(),
): Promise<RestaurantActivity | Failure> {
  const refused = refuse(viewer);
  if (refused) return refused;
  try {
    const json = await asOperator(async (tx) => {
      const rows = await tx.execute<{ activity: ActivityJson }>(
        sql`select operator_restaurant_activity(${viewer!.userId}, ${restaurantId}::uuid, ${now.toISOString()}::timestamptz) as activity`,
      );
      return rows.rows[0]!.activity;
    });
    return {
      ok: true,
      weeklyVisits: (json.weekly_visits ?? []).map((row) => ({ weekStart: row.week_start, visits: Number(row.visits) })),
      campaigns: (json.campaigns ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        status: row.status,
        channel: row.channel,
        when: new Date(row.when_at).toISOString(),
        automatic: row.automatic,
        reached: Number(row.reached),
        cameBack: Number(row.came_back),
        costCents: Number(row.actual_cost_cents ?? 0),
      })),
      autoMessages: json.auto_messages ?? [],
      specialsActive: Number(json.specials_active),
      menuItems: Number(json.menu_items),
      staff: Number(json.staff),
      rewardsRedeemed30: Number(json.rewards_redeemed_30),
      signIns: (json.sign_ins ?? []).map((row) => ({
        email: row.email,
        role: row.role,
        lastSignIn: row.last_sign_in ? new Date(row.last_sign_in).toISOString() : null,
      })),
      activity: (json.activity ?? []).map((row) => ({
        action: row.action,
        actorType: row.actor_type,
        at: new Date(row.created_at).toISOString(),
        meta: plainMeta(row.meta),
      })),
    };
  } catch (error) {
    return { ok: false, message: restaurantMessageForRefusal(opsRefusalCode(error)) };
  }
}

/** reTable's team starts working inside a restaurant's account (as its manager, up to 4 hours). */
export async function startSupport(
  viewer: Viewer | null,
  restaurantId: string,
  reason: string,
): Promise<{ ok: true } | Failure> {
  const refused = refuse(viewer) ?? (await guardWrite(viewer));
  if (refused) return refused;
  if (reason.trim().length < 3) return { ok: false, message: "Write a short reason (at least 3 characters). The owner can see it." };
  try {
    await asOperator(async (tx) =>
      tx.execute(sql`select start_support(${viewer!.userId}, ${restaurantId}::uuid, ${reason.trim()})`),
    );
    return { ok: true };
  } catch (error) {
    return { ok: false, message: restaurantMessageForRefusal(opsRefusalCode(error)) };
  }
}

/** Ends this login's support session, if it has one, and makes it an operator again. */
export async function endSupport(userId: string): Promise<boolean> {
  return asOperator(async (tx) => {
    const rows = await tx.execute<{ ended: boolean }>(sql`select end_support(${userId}) as ended`);
    return rows.rows[0]?.ended === true;
  });
}

/** This login's open support session, ended first if its time is up. */
export async function currentSupport(
  userId: string,
  now = Date.now(),
): Promise<{ restaurantId: string; restaurantName: string; endsAt: string } | "ended" | null> {
  const open = await asOperator(async (tx) => {
    const rows = await tx.execute<{ restaurant_id: string; restaurant_name: string; ends_at: string | Date }>(
      sql`select * from my_support_session(${userId})`,
    );
    return rows.rows[0] ?? null;
  });
  if (!open) return null;
  if (new Date(open.ends_at).getTime() <= now) {
    await endSupport(userId);
    return "ended";
  }
  return { restaurantId: open.restaurant_id, restaurantName: open.restaurant_name, endsAt: new Date(open.ends_at).toISOString() };
}

export interface ConsoleCounts {
  ok: true;
  needsHelp: number;
  pendingTopups: number;
  awaitingApproval: number;
}

/** The small numbers beside the console's menu links. No call to BulkSMS, so it stays quick. */
export async function loadConsoleCounts(viewer: Viewer | null, now = new Date()): Promise<ConsoleCounts | Failure> {
  const refused = refuse(viewer);
  if (refused) return refused;
  try {
    const [counts, health] = await Promise.all([
      asOperator(async (tx) => {
        const rows = await tx.execute<{ overview: OverviewJson }>(
          sql`select operator_platform_overview(${viewer!.userId}, ${now.toISOString()}::timestamptz) as overview`,
        );
        return rows.rows[0]!.overview;
      }),
      loadRestaurantHealth(viewer, now),
    ]);
    return {
      ok: true,
      needsHelp: health.ok ? health.rows.filter((row) => row.flags.length > 0).length : 0,
      pendingTopups: Number(counts.pending_topups),
      awaitingApproval: Number(counts.awaiting_approval),
    };
  } catch (error) {
    return { ok: false, message: restaurantMessageForRefusal(opsRefusalCode(error)) };
  }
}
