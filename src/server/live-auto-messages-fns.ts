import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Server functions for automatic messages. The restaurant and the caller come from the server session.

const settings = z.object({
  kind: z.enum(["miss_you", "birthday", "almost_reward"]),
  enabled: z.boolean(),
  channel: z.enum(["push", "sms", "both"]),
  body: z.string().max(600),
  days: z.number().int(),
  remaining: z.number().int(),
});

export const getAutoMessagesFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadAutoMessages }] = await Promise.all([import("./auth-viewer"), import("./live-auto-messages")]);
  return loadAutoMessages(await readViewer());
});

export const saveAutoMessageFn = createServerFn({ method: "POST" })
  .validator(settings)
  .handler(async ({ data }) => {
    const [{ readViewer }, { saveAutoMessage }] = await Promise.all([import("./auth-viewer"), import("./live-auto-messages")]);
    return saveAutoMessage(await readViewer(), data);
  });
