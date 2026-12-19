// Which cron routes each Cloudflare schedule calls, in order. The schedule strings here must match
// `triggers.crons` in wrangler.jsonc exactly: a test checks that they do.
//
// The database (Neon, free plan) only sleeps after 5 minutes without a query, and the free plan has
// 100 compute hours a month. A run every minute kept it awake all day and night and used them up
// (19 December 2026). So sending runs every 15 minutes, only while messages may go out (08:00 to
// 20:00 in South Africa: quiet hours hold everything else until 08:00), and settling rides along.

export const CRON_ROUTES: Readonly<Record<string, readonly string[]>> = {
  // Every 15 minutes from 06:00 to 17:45 UTC (08:00 to 19:45 in South Africa): send what is due,
  // then settle campaigns whose messages are all final.
  "*/15 6-17 * * *": ["/api/cron/dispatch", "/api/cron/settle"],
  // Once a day at 06:00 UTC (08:00 in South Africa): low-credit notes, free SMS, automatic messages.
  "0 6 * * *": ["/api/cron/nightly"],
};

/** The routes for a schedule string, in order, or an empty list for one we do not know. */
export function cronRoutesFor(cron: string): readonly string[] {
  return CRON_ROUTES[cron] ?? [];
}

/**
 * Timed jobs are paused until Neon's monthly allowance resets (19 December 2026: the month's free
 * hours were nearly used up, and no real restaurant is on reTable yet). They start again on their
 * own at this moment, with no deploy needed. "Send now" campaigns still go out while paused.
 */
export const TIMED_JOBS_PAUSED_UNTIL = Date.parse("2027-01-01T00:00:00Z");

/** True while the timed jobs should do nothing at all (not even wake the database). */
export function timedJobsPaused(now: number = Date.now()): boolean {
  return now < TIMED_JOBS_PAUSED_UNTIL;
}
