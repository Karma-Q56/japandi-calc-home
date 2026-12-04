import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

// Server functions for the console's SMS setup panel. The operator comes from the server session.

/** The public address of this site, read from the request on the server (never from the browser). */
function requestOrigin(): string | null {
  const host = getRequestHeaders().get("host")?.trim();
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return null;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  return `${local ? "http" : "https"}://${host}`;
}

export const getSmsSetupFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { getSmsSetup }] = await Promise.all([import("./auth-viewer"), import("./live-ops-sms")]);
  return getSmsSetup(await readViewer(), requestOrigin());
});

export const connectSmsFn = createServerFn({ method: "POST" }).handler(async () => {
  const [{ readViewer }, { connectSms }] = await Promise.all([import("./auth-viewer"), import("./live-ops-sms")]);
  return connectSms(await readViewer(), requestOrigin());
});

export const sendTestSmsFn = createServerFn({ method: "POST" })
  .validator(z.object({ phone: z.string().trim().min(9).max(20) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { sendTestSms }] = await Promise.all([import("./auth-viewer"), import("./live-ops-sms")]);
    return sendTestSms(await readViewer(), data.phone);
  });
