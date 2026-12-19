import { createFileRoute } from "@tanstack/react-router";
import { cronAuthorized } from "@/server/cron-auth";
import { runLiveDispatch } from "@/server/live-dispatch";

/** Most sending batches in one run (each batch is up to 25 texts and 25 alerts). */
const DISPATCH_PASSES = 10;

type Env = Record<string, string | undefined>;

export const Route = createFileRoute("/api/cron/dispatch")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = process.env as Env;
        if (!cronAuthorized(request, env)) return new Response("Unauthorized", { status: 401 });
        const databaseUrl = env["DATABASE_URL"];
        if (!databaseUrl) return new Response("Not configured", { status: 503 });
        try {
          // Runs are 15 minutes apart, so each run keeps sending batches while there is work,
          // up to DISPATCH_PASSES batches or about 20 seconds.
          const started = Date.now();
          const total = { claimed: 0, queued: 0, sent: 0, failed: 0, deferred: 0, pushSent: 0, passes: 0 };
          for (let pass = 0; pass < DISPATCH_PASSES && Date.now() - started < 20_000; pass++) {
            const result = await runLiveDispatch(databaseUrl, env);
            total.passes += 1;
            total.claimed += result.claimed;
            total.queued += result.queued;
            total.sent += result.sent;
            total.failed += result.failed;
            total.deferred += result.deferred;
            total.pushSent += result.pushSent;
            if (result.claimed + result.queued + result.sent + result.failed + result.pushSent === 0) break;
          }
          return Response.json(total, { headers: { "Cache-Control": "no-store" } });
        } catch {
          // Log nothing sensitive: the driver error can include message text.
          return new Response("Dispatch failed", { status: 500 });
        }
      },
    },
  },
});
