import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { changeLabel, checkWindow, buildCsv, type InsightWindow } from "@/lib/live-insights";
import { offerResult, type OfferResult } from "@/lib/offer-results";

// Insights are read only. Days are Johannesburg dates, matching the rest of the domain.
const DAY_SQL = `(s.created_at at time zone 'Africa/Johannesburg')::date`;

const databaseUrl = () => {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
};

const canManage = (viewer: Viewer) =>
  (viewer.role === "owner" || viewer.role === "manager") && viewer.restaurantId !== null;

export type GuestsInsight = {
  window: InsightWindow;
  newGuests: number;
  newGuestsChange: string;
  returningGuests: number;
  lapsedGuests: number;
  lapsedDays: number;
  dailyNew: { day: string; count: number }[];
};

export type PerformanceInsight = {
  window: InsightWindow;
  visits: number;
  visitsChange: string;
  uniqueGuests: number;
  rewardsEarned: number;
  dailyVisits: { day: string; count: number }[];
  topItems: { name: string; quantity: number }[];
  tillOrdersEnabled: boolean;
};

type OfferRow = {
  key: string;
  name: string;
  automatic: boolean;
  sends: number;
  last_sent_at: string | Date;
  cost_cents: number;
  reached: number;
  came_back: number;
  code_used: number;
  campaign_id: string | null;
};

export type OffersInsight = {
  window: InsightWindow;
  campaigns: OfferResult[];
  specials: { id: string; title: string; uses: number; guests: number }[];
};

export type InsightsResult =
  | { ok: true; restaurantName: string; guests: GuestsInsight; performance: PerformanceInsight; offers: OffersInsight }
  | { ok: false; message: string };

async function loadCore(viewer: Viewer, window: InsightWindow) {
  const prevDays = Math.round(
    (Date.parse(`${window.to}T00:00:00Z`) - Date.parse(`${window.from}T00:00:00Z`)) / 86400000,
  ) + 1;
  const prevFrom = new Date(Date.parse(`${window.from}T00:00:00Z`) - prevDays * 86400000)
    .toISOString()
    .slice(0, 10);
  const restaurantId = viewer.restaurantId;
  return withContext(
    { databaseUrl: databaseUrl(), restaurantId, isOperator: false },
    async (tx) => {
      const visits = await tx.execute<{ day: string; visits: number }>(sql`
        select to_char(${sql.raw(DAY_SQL)}, 'YYYY-MM-DD') as day,
               count(*)::int as visits
        from stamp_event s
        where s.restaurant_id = ${restaurantId}
          and s.status = 'valid' and s.reason = 'visit'
          and ${sql.raw(DAY_SQL)} between ${window.from}::date and ${window.to}::date
        group by 1 order by 1
      `);
      const unique = await tx.execute<{ n: number }>(sql`
        select count(distinct s.membership_id)::int as n from stamp_event s
        where s.restaurant_id = ${restaurantId} and s.status = 'valid' and s.reason = 'visit'
          and ${sql.raw(DAY_SQL)} between ${window.from}::date and ${window.to}::date
      `);
      const previous = await tx.execute<{ visits: number }>(sql`
        select count(*)::int as visits from stamp_event s
        where s.restaurant_id = ${restaurantId} and s.status = 'valid' and s.reason = 'visit'
          and ${sql.raw(DAY_SQL)} between ${prevFrom}::date and ${window.from}::date - 1
      `);
      const newGuests = await tx.execute<{ n: number }>(sql`
        select count(*)::int as n from membership m
        where m.restaurant_id = ${restaurantId}
          and (m.joined_at at time zone 'Africa/Johannesburg')::date
              between ${window.from}::date and ${window.to}::date
      `);
      const newByDay = await tx.execute<{ day: string; count: number }>(sql`
        select to_char((m.joined_at at time zone 'Africa/Johannesburg')::date, 'YYYY-MM-DD') as day,
               count(*)::int as count
        from membership m
        where m.restaurant_id = ${restaurantId}
          and (m.joined_at at time zone 'Africa/Johannesburg')::date
              between ${window.from}::date and ${window.to}::date
        group by 1 order by 1
      `);
      const returning = await tx.execute<{ n: number }>(sql`
        select count(distinct s.membership_id)::int as n from stamp_event s
        join membership m on m.id = s.membership_id
        where s.restaurant_id = ${restaurantId} and s.status = 'valid' and s.reason = 'visit'
          and ${sql.raw(DAY_SQL)} between ${window.from}::date and ${window.to}::date
          and (m.joined_at at time zone 'Africa/Johannesburg')::date < ${window.from}::date
      `);
      const newPrev = await tx.execute<{ n: number }>(sql`
        select count(*)::int as n from membership m
        where m.restaurant_id = ${restaurantId}
          and (m.joined_at at time zone 'Africa/Johannesburg')::date
              between ${prevFrom}::date and ${window.from}::date - 1
      `);
      const lapsed = await tx.execute<{ n: number }>(sql`
        select count(*)::int as n from membership m
        where m.restaurant_id = ${restaurantId}
          and m.last_visit_at is not null
          and m.last_visit_at < now() - interval '30 days'
      `);
      const rewards = await tx.execute<{ n: number }>(sql`
        select count(*)::int as n from reward r
        where r.restaurant_id = ${restaurantId}
          and (r.earned_at at time zone 'Africa/Johannesburg')::date
              between ${window.from}::date and ${window.to}::date
      `);
      const items = await tx.execute<{ name: string; quantity: number }>(sql`
        select mi.name, sum(vi.quantity)::int as quantity
        from visit_item vi
        join menu_item mi on mi.id = vi.menu_item_id
        where vi.restaurant_id = ${restaurantId}
          and (vi.created_at at time zone 'Africa/Johannesburg')::date
              between ${window.from}::date and ${window.to}::date
        group by mi.name order by quantity desc, mi.name limit 10
      `);
      // Offers sent in the window. Automatic messages are grouped per automatic message.
      // "Came back" is a real visit (not a bonus stamp) within 7 days after that guest's message.
      const offers = await tx.execute<OfferRow>(sql`
        with sent as (
          select c.id, coalesce(c.audience->>'auto_id', c.id::text) as grp, c.name, c.sent_at,
                 c.actual_cost_cents, (c.audience->>'auto_id') is not null as automatic
          from campaign c
          where c.restaurant_id = ${restaurantId} and c.sent_at is not null
            and (c.sent_at at time zone 'Africa/Johannesburg')::date between ${window.from}::date and ${window.to}::date
        ),
        reached as (
          select s.grp, m.membership_id, coalesce(m.sent_at, s.sent_at) as at
          from sent s join message m on m.campaign_id = s.id
          where m.status in ('sent', 'delivered')
        ),
        back as (
          select distinct r.grp, r.membership_id from reached r
          where exists (
            select 1 from stamp_event st
            where st.membership_id = r.membership_id and st.restaurant_id = ${restaurantId}
              and st.status = 'valid' and st.reason = 'visit'
              and st.created_at > r.at and st.created_at <= r.at + interval '7 days'
          )
        )
        select s.grp as key,
               (array_agg(s.name order by s.sent_at desc))[1] as name,
               bool_or(s.automatic) as automatic,
               count(*)::int as sends,
               max(s.sent_at) as last_sent_at,
               coalesce(sum(s.actual_cost_cents), 0)::int as cost_cents,
               (select count(distinct r.membership_id) from reached r where r.grp = s.grp)::int as reached,
               (select count(*) from back b where b.grp = s.grp)::int as came_back,
               (select count(*) from redemption rd
                 where rd.campaign_id = any(array_agg(s.id)) and rd.kind = 'campaign' and rd.reversed_at is null)::int as code_used,
               (case when array_length(array_agg(s.id), 1) = 1 then (array_agg(s.id))[1]::text end) as campaign_id
        from sent s
        group by s.grp
        order by max(s.sent_at) desc
        limit 50
      `);
      const specialUses = await tx.execute<{ id: string; title: string; uses: number; guests: number }>(sql`
        select sp.id, sp.title, count(*)::int as uses, count(distinct u.membership_id)::int as guests
        from special_use u join special sp on sp.id = u.special_id
        where u.restaurant_id = ${restaurantId}
          and (u.used_at at time zone 'Africa/Johannesburg')::date between ${window.from}::date and ${window.to}::date
        group by sp.id, sp.title order by uses desc, sp.title limit 20
      `);
      const till = await tx.execute<{ tillOn: boolean; name: string }>(sql`
        select orders_at_till as "tillOn", name from restaurant where id = ${restaurantId} limit 1
      `);
      return {
        visits: visits.rows,
        uniqueGuests: Number(unique.rows[0]?.n ?? 0),
        previousVisits: Number(previous.rows[0]?.visits ?? 0),
        newGuests: Number(newGuests.rows[0]?.n ?? 0),
        newByDay: newByDay.rows,
        returning: Number(returning.rows[0]?.n ?? 0),
        newPrev: Number(newPrev.rows[0]?.n ?? 0),
        lapsed: Number(lapsed.rows[0]?.n ?? 0),
        rewards: Number(rewards.rows[0]?.n ?? 0),
        items: items.rows,
        offers: offers.rows,
        specialUses: specialUses.rows,
        tillOn: till.rows[0]?.tillOn === true,
        restaurantName: till.rows[0]?.name ?? "",
      };
    },
  );
}

/** Insights for the signed-in restaurant over an inclusive from/to window. */
export async function loadInsights(
  viewer: Viewer,
  from: string,
  to: string,
): Promise<InsightsResult> {
  if (!canManage(viewer)) return { ok: false, message: "Only the owner or a manager can see insights." };
  const problem = checkWindow(from, to);
  if (problem) return { ok: false, message: problem };
  const window = { from, to };
  const core = await loadCore(viewer, window);
  const visitsTotal = core.visits.reduce((sum, row) => sum + Number(row.visits), 0);
  return {
    ok: true,
    restaurantName: core.restaurantName,
    guests: {
      window,
      newGuests: core.newGuests,
      newGuestsChange: changeLabel(core.newGuests, core.newPrev),
      returningGuests: core.returning,
      lapsedGuests: core.lapsed,
      lapsedDays: 30,
      dailyNew: core.newByDay.map((row) => ({ day: row.day, count: Number(row.count) })),
    },
    performance: {
      window,
      visits: visitsTotal,
      visitsChange: changeLabel(visitsTotal, core.previousVisits),
      uniqueGuests: core.uniqueGuests,
      rewardsEarned: core.rewards,
      dailyVisits: core.visits.map((row) => ({ day: row.day, count: Number(row.visits) })),
      topItems: core.items.map((row) => ({ name: row.name, quantity: Number(row.quantity) })),
      tillOrdersEnabled: core.tillOn,
    },
    offers: {
      window,
      campaigns: core.offers.map((row) =>
        offerResult({
          key: row.key,
          name: row.name,
          automatic: row.automatic,
          sends: Number(row.sends),
          lastSentAt: new Date(row.last_sent_at).toISOString(),
          costCents: Number(row.cost_cents),
          reached: Number(row.reached),
          cameBack: Number(row.came_back),
          codeUsed: Number(row.code_used),
          campaignId: row.campaign_id,
        }),
      ),
      specials: core.specialUses.map((row) => ({ id: row.id, title: row.title, uses: Number(row.uses), guests: Number(row.guests) })),
    },
  };
}

/** Builds a CSV of daily counts. Counts and dates only, never guest details. */
export async function buildInsightsCsv(
  viewer: Viewer,
  from: string,
  to: string,
): Promise<{ ok: true; csv: string } | { ok: false; message: string; status: number }> {
  if (!canManage(viewer)) return { ok: false, message: "Only the owner or a manager can download this.", status: 403 };
  const allowed = await withContext(
    { databaseUrl: databaseUrl(), restaurantId: viewer.restaurantId, isOperator: false },
    async (tx) => {
      const limit = await tx.execute<{ n: number }>(sql`
        select count(*)::int as n from rate_limit_hit
        where bucket = 'report-csv' and key = ${viewer.userId}
          and created_at > now() - interval '1 hour'
      `);
      if (Number(limit.rows[0]?.n ?? 0) >= 10) return false;
      await tx.execute(sql`
        insert into rate_limit_hit (bucket, key) values ('report-csv', ${viewer.userId})
      `);
      return true;
    },
  );
  if (!allowed) return { ok: false, message: "Too many downloads in an hour. Try again later.", status: 429 };
  const result = await loadInsights(viewer, from, to);
  if (!result.ok) return { ok: false, message: result.message, status: 400 };
  const byDay = new Map<string, { visits: number; newGuests: number }>();
  for (const row of result.performance.dailyVisits) byDay.set(row.day, { visits: row.count, newGuests: 0 });
  for (const row of result.guests.dailyNew) {
    const existing = byDay.get(row.day) ?? { visits: 0, newGuests: 0 };
    byDay.set(row.day, { ...existing, newGuests: row.count });
  }
  const rows = [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, counts]) => ({ date: day, visits: counts.visits, new_guests: counts.newGuests }));
  return { ok: true, csv: buildCsv(["date", "visits", "new_guests"], rows) };
}
