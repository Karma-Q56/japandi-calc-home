import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MESSAGE_TOPICS } from "@/config/message-topics";

// Live server functions for creating campaigns (D15).
// The restaurant comes from the server session, never from the browser.

const audienceSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("everyone") }),
  z.object({ type: z.literal("new"), days: z.number().int().min(1).max(365) }),
  z.object({ type: z.literal("lapsed30"), days: z.number().int().min(1).max(730) }),
  z.object({ type: z.literal("close_to_reward"), remaining: z.number().int().min(1).max(10) }),
  z.object({ type: z.literal("weekday"), weekday: z.number().int().min(0).max(6) }),
  z.object({ type: z.literal("birthday_month"), month: z.number().int().min(1).max(12) }),
  z.object({ type: z.literal("saved_list"), listId: z.string().uuid() }),
]);

/** Count the guests an audience reaches, on the server. */
export const countRecipientsFn = createServerFn({ method: "POST" })
  .validator(z.object({ audience: audienceSchema, topic: z.enum(MESSAGE_TOPICS).optional() }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { countCampaignRecipients }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-campaign-create"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return countCampaignRecipients(viewer, { ...data.audience, topic: data.topic ?? "promotions" });
  });

/** Create a campaign and reserve its estimated cost. */
export const createCampaignFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: z.string().max(200),
      body: z.string().max(1000),
      code: z.string().max(20),
      audience: audienceSchema,
      topic: z.enum(MESSAGE_TOPICS).optional(),
      scheduledAt: z.string().max(40),
      segments: z.number().int().min(0).max(100),
      channel: z.enum(["sms", "push", "both"]).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const [{ readViewer }, { createLiveCampaign }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-campaign-create"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    const { topic, ...rest } = data;
    const created = await createLiveCampaign(viewer, { ...rest, audience: { ...data.audience, topic: topic ?? "promotions" } });
    // Scheduled sending runs every 15 minutes (src/lib/cron-schedule.ts). A campaign meant to go out
    // now starts straight away instead: one sending pass, while the database is awake anyway.
    if (created.ok && Date.parse(data.scheduledAt) <= Date.now() + 2 * 60_000) {
      try {
        const { runLiveDispatch } = await import("./live-dispatch");
        const url = process.env["DATABASE_URL"];
        if (url) await runLiveDispatch(url, process.env as Record<string, string | undefined>, Date.now() + 2 * 60_000);
      } catch {
        // The next scheduled run sends it. Nothing the owner needs to see.
      }
    }
    return created;
  });
