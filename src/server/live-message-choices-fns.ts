import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { CHOICE_CHANNELS, MESSAGE_TOPICS } from "@/config/message-topics";

// Live server functions for a guest's message choices. The guest comes from the session.

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/);

export const getMyMessageSettingsFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: slugSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { loadMyMessageSettings }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-message-choices"),
    ]);
    return loadMyMessageSettings(await readViewer(), data.slug);
  });

export const saveMyMessageChoiceFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      slug: slugSchema,
      topic: z.enum(MESSAGE_TOPICS),
      channel: z.enum(CHOICE_CHANNELS),
      allowed: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    const [{ readViewer }, { saveMyMessageChoice }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-message-choices"),
    ]);
    return saveMyMessageChoice(await readViewer(), data);
  });

export const saveMyChannelFn = createServerFn({ method: "POST" })
  .validator(z.object({ slug: slugSchema, channel: z.enum(["sms", "push"]), on: z.boolean() }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { saveMyChannel }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-message-choices"),
    ]);
    return saveMyChannel(await readViewer(), data);
  });
