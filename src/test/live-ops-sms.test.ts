import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Viewer } from "@/server/auth-viewer";

const send = vi.fn();
const mode = { value: "live" };
const hits = { n: 0 };

vi.mock("@/server/db/mode", () => ({ getDataMode: () => mode.value, requireDatabaseUrl: () => "postgres://test" }));
vi.mock("@/server/db", () => ({
  withContext: async (_options: unknown, work: (tx: unknown) => Promise<unknown>) =>
    work({
      execute: async (query: { queryChunks?: unknown[] }) => {
        const text = JSON.stringify(query.queryChunks ?? query);
        if (text.includes("count(*)")) return { rows: [{ n: hits.n }] };
        if (text.includes("insert into rate_limit_hit")) hits.n += 1;
        if (text.includes("delete from rate_limit_hit")) hits.n = Math.max(0, hits.n - 1);
        return { rows: [] };
      },
    }),
}));
vi.mock("@/server/sms", () => ({
  createBulkSmsFromEnv: () => ({ send, creditBalance: async () => 10, webhookStatus: async () => ({ SENT: true, RECEIVED: false }) }),
}));

const { getSmsSetup, sendTestSms, setupFailure, testSendFailure, TEST_SMS_BODY } = await import("@/server/live-ops-sms");
const { BulkSmsSendError, BulkSmsSetupError } = await import("@/server/sms/BulkSmsProvider");

const operator = { userId: "op-1", role: "operator" } as unknown as Viewer;
const owner = { userId: "owner-1", role: "owner", restaurantId: "r-1" } as unknown as Viewer;

describe("console SMS setup", () => {
  beforeEach(() => {
    send.mockReset().mockResolvedValue({ providerMessageId: "m1" });
    mode.value = "live";
    hits.n = 0;
  });

  it("is for reTable's team only", async () => {
    expect(await getSmsSetup(owner, "https://x.example")).toMatchObject({ ok: false });
    expect(await getSmsSetup(null, "https://x.example")).toMatchObject({ ok: false });
    expect(await sendTestSms(owner, "0821234567")).toMatchObject({ ok: false });
    expect(send).not.toHaveBeenCalled();
  });

  it("only works on the live app", async () => {
    mode.value = "demo";
    expect(await sendTestSms(operator, "0821234567")).toMatchObject({ ok: false });
    expect(send).not.toHaveBeenCalled();
  });

  it("shows credit and which reports are on", async () => {
    expect(await getSmsSetup(operator, "https://x.example")).toMatchObject({
      ok: true,
      configured: true,
      credits: 10,
      deliveryReports: true,
      replies: false,
    });
  });

  it("sends the test text to a South African cellphone in international form", async () => {
    expect(await sendTestSms(operator, "068 123 4567")).toMatchObject({ ok: true });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: "+27681234567", body: TEST_SMS_BODY }));
  });

  it("refuses numbers that are not South African cellphones", async () => {
    expect(await sendTestSms(operator, "011 123 4567")).toMatchObject({ ok: false });
    expect(await sendTestSms(operator, "+44 7700 900123")).toMatchObject({ ok: false });
    expect(send).not.toHaveBeenCalled();
  });

  it("allows five test texts an hour", async () => {
    for (let i = 0; i < 5; i += 1) expect(await sendTestSms(operator, "0821234567")).toMatchObject({ ok: true });
    expect(await sendTestSms(operator, "0821234567")).toMatchObject({ ok: false, message: expect.stringContaining("5 test texts") });
    expect(send).toHaveBeenCalledTimes(5);
  });

  it("explains refused keys and a missing secret in plain words", () => {
    expect(setupFailure(new BulkSmsSetupError(401)).message).toContain("did not accept the keys");
    expect(setupFailure(new BulkSmsSetupError("no_secret")).message).toContain("secret is missing");
    expect(setupFailure(new Error("network")).message).toContain("Could not reach BulkSMS");
  });

  it("shows BulkSMS's own reason when a test send is refused", async () => {
    send.mockRejectedValueOnce(new BulkSmsSendError(400, "Bad Request: something about the route"));
    expect(await sendTestSms(operator, "0821234567")).toMatchObject({
      ok: false,
      message: 'BulkSMS did not send it (code 400). BulkSMS said: "Bad Request: something about the route".',
    });
    expect(testSendFailure(new Error("offline"))).toContain("Could not reach BulkSMS");
  });

  it("does not count a test text BulkSMS refused", async () => {
    send.mockRejectedValue(new BulkSmsSendError(403, "Forbidden"));
    for (let i = 0; i < 7; i += 1) {
      expect(await sendTestSms(operator, "0821234567")).toMatchObject({ ok: false, message: expect.stringContaining("code 403") });
    }
    expect(hits.n).toBe(0);
  });
});
