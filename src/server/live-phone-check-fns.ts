import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// The signed-in guest confirms their mobile number. The guest comes from the session.
export const getPhoneCheckFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { phoneCheckState }] = await Promise.all([import("./auth-viewer"), import("./live-phone-check")]);
    return phoneCheckState(await readViewer(), data.slug).catch(() => null);
  });

export const sendPhoneCodeFn = createServerFn({ method: "POST" }).handler(async () => {
  const [{ readViewer }, { sendPhoneCode }] = await Promise.all([import("./auth-viewer"), import("./live-phone-check")]);
  return sendPhoneCode(await readViewer());
});

export const confirmPhoneCodeFn = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.string().min(1).max(20) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { confirmPhoneCode }] = await Promise.all([import("./auth-viewer"), import("./live-phone-check")]);
    return confirmPhoneCode(await readViewer(), data.code);
  });

// The owner names the welcome treat (empty for none). The restaurant comes from the session.
export const saveWelcomeTreatFn = createServerFn({ method: "POST" })
  .validator(z.object({ treat: z.string().max(80) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { saveWelcomeTreat }] = await Promise.all([import("./auth-viewer"), import("./live-welcome-treat")]);
    return saveWelcomeTreat(await readViewer(), data.treat);
  });
