import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// The signed-in guest adds their birthday. Day and month only; the guest comes from the session.
export const setMyBirthdayFn = createServerFn({ method: "POST" })
  .validator(z.object({ day: z.number().int().min(1).max(31), month: z.number().int().min(1).max(12) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { setMyBirthday }] = await Promise.all([import("./auth-viewer"), import("./live-birthday")]);
    return setMyBirthday(await readViewer(), data);
  });

export const hasMyBirthdayFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { hasMyBirthday }] = await Promise.all([import("./auth-viewer"), import("./live-birthday")]);
  return { hasBirthday: await hasMyBirthday(await readViewer()) };
});
