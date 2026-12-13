import { describe, expect, it, vi } from "vitest";
import { BulkSmsProvider, BulkSmsSendError, BulkSmsSetupError, bulkSmsReference } from "@/server/sms/BulkSmsProvider";

const ORIGIN = "https://retable.example";

type Hook = { id: number; name: string; url: string; triggerScope: string; active: boolean };

/** A small stand-in for the BulkSMS API that keeps its webhooks in memory. */
function fakeBulkSms(options: { hooks?: Hook[]; status?: number; balance?: number } = {}) {
  const hooks: Hook[] = [...(options.hooks ?? [])];
  const calls: { method: string; path: string; body?: unknown }[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(url)).pathname.replace("/v1", "");
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    if (options.status) return new Response("{}", { status: options.status });
    if (path === "/profile") return Response.json({ credits: { balance: options.balance ?? 120 } });
    if (path === "/webhooks" && method === "GET") return Response.json(hooks);
    if (path === "/webhooks" && method === "POST") {
      hooks.push({ id: hooks.length + 1, ...body });
      return Response.json(hooks.at(-1), { status: 201 });
    }
    const match = path.match(/^\/webhooks\/(\d+)$/);
    if (match && method === "POST") {
      const hook = hooks.find((item) => item.id === Number(match[1]));
      if (!hook) return new Response("{}", { status: 404 });
      Object.assign(hook, body);
      return Response.json(hook);
    }
    return new Response("{}", { status: 404 });
  });
  return { hooks, calls, fetchImpl: fetchImpl as unknown as typeof fetch };
}

function provider(fake: ReturnType<typeof fakeBulkSms>, webhookSecret = "s3cret") {
  return new BulkSmsProvider({ tokenId: "id", tokenSecret: "secret", webhookSecret, fetchImpl: fake.fetchImpl });
}

describe("BulkSMS setup", () => {
  it("creates both report addresses, pointing at the right webhook kinds", async () => {
    const fake = fakeBulkSms();
    const result = await provider(fake).connectWebhooks(ORIGIN);
    expect(result).toEqual({ created: 2, updated: 0, kept: 0 });
    const sent = fake.hooks.find((hook) => hook.triggerScope === "SENT");
    const received = fake.hooks.find((hook) => hook.triggerScope === "RECEIVED");
    expect(sent?.url).toBe(`${ORIGIN}/api/webhooks/sms/bulksms?secret=s3cret`);
    expect(received?.url).toBe(`${ORIGIN}/api/webhooks/sms/bulksms?kind=inbound&secret=s3cret`);
    expect(await provider(fake).webhookStatus(ORIGIN)).toEqual({ SENT: true, RECEIVED: true });
  });

  it("changes nothing when run a second time", async () => {
    const fake = fakeBulkSms();
    await provider(fake).connectWebhooks(ORIGIN);
    const posts = fake.calls.filter((call) => call.method === "POST").length;
    expect(await provider(fake).connectWebhooks(ORIGIN)).toEqual({ created: 0, updated: 0, kept: 2 });
    expect(fake.calls.filter((call) => call.method === "POST").length).toBe(posts);
  });

  it("updates our own address when the secret changed or it was switched off, and leaves other webhooks alone", async () => {
    const fake = fakeBulkSms({
      hooks: [
        { id: 1, name: "old", url: `${ORIGIN}/api/webhooks/sms/bulksms?secret=old`, triggerScope: "SENT", active: true },
        { id: 2, name: "off", url: `${ORIGIN}/api/webhooks/sms/bulksms?kind=inbound&secret=s3cret`, triggerScope: "RECEIVED", active: false },
        { id: 3, name: "someone else", url: "https://other.example/hook", triggerScope: "SENT", active: true },
      ],
    });
    expect(await provider(fake).connectWebhooks(ORIGIN)).toEqual({ created: 0, updated: 2, kept: 0 });
    expect(fake.hooks.find((hook) => hook.id === 1)?.url).toContain("secret=s3cret");
    expect(fake.hooks.find((hook) => hook.id === 2)?.active).toBe(true);
    expect(fake.hooks.find((hook) => hook.id === 3)?.url).toBe("https://other.example/hook");
    expect(fake.hooks).toHaveLength(3);
  });

  it("reports the status as off when the secret in BulkSMS is out of date", async () => {
    const fake = fakeBulkSms({
      hooks: [{ id: 1, name: "old", url: `${ORIGIN}/api/webhooks/sms/bulksms?secret=old`, triggerScope: "SENT", active: true }],
    });
    expect(await provider(fake).webhookStatus(ORIGIN)).toEqual({ SENT: false, RECEIVED: false });
  });

  it("refuses to connect without a webhook secret, so it never sets up an address anyone could call", async () => {
    const fake = fakeBulkSms();
    await expect(provider(fake, "").connectWebhooks(ORIGIN)).rejects.toBeInstanceOf(BulkSmsSetupError);
    expect(fake.calls.filter((call) => call.method === "POST")).toHaveLength(0);
  });

  it("reads the credit balance and turns refused keys into a setup error", async () => {
    expect(await provider(fakeBulkSms({ balance: 37.5 })).creditBalance()).toBe(37.5);
    await expect(provider(fakeBulkSms({ status: 401 })).creditBalance()).rejects.toMatchObject({ reason: 401 });
  });

  it("calls the global fetch the way Cloudflare Workers allows (never as a method of the provider)", async () => {
    // Workers throws "Illegal invocation" when fetch runs with `this` set to another object.
    const strictFetch = vi.fn(function (this: unknown) {
      if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
      return Promise.resolve(Response.json([{ id: "m1", numberOfParts: 1 }]));
    });
    vi.stubGlobal("fetch", strictFetch);
    try {
      const sms = new BulkSmsProvider({ tokenId: "id", tokenSecret: "secret", webhookSecret: "s" });
      await expect(sms.send({ to: "+27821234567", body: "hi", reference: "r1" })).resolves.toMatchObject({ providerMessageId: "m1" });
      expect(strictFetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps BulkSMS's reason for a refused send, without the phone number", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ title: "Forbidden", detail: "Insufficient credits to send to +27 82 123 4567" }, { status: 403 }),
    ) as unknown as typeof fetch;
    const sms = new BulkSmsProvider({ tokenId: "id", tokenSecret: "secret", webhookSecret: "s", fetchImpl });
    const error = await sms.send({ to: "+27821234567", body: "hi", reference: "r1" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BulkSmsSendError);
    expect(error).toMatchObject({ status: 403, message: "BulkSMS send failed with HTTP 403" });
    expect((error as BulkSmsSendError).detail).toBe("Forbidden: Insufficient credits to send to [number]");
  });

  it("sends a reference BulkSMS accepts (1 to 20 letters or digits)", async () => {
    let sent: { userSuppliedId?: string } = {};
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      sent = JSON.parse(String(init?.body));
      return Response.json([{ id: "m1" }], { status: 201 });
    }) as unknown as typeof fetch;
    const sms = new BulkSmsProvider({ tokenId: "id", tokenSecret: "secret", webhookSecret: "s", fetchImpl });
    for (const reference of ["5f0c8a1e-3b7d-4c2a-9e61-0d2f4b8a7c13", "test-5f0c8a1e-3b7d-4c2a-9e61-0d2f4b8a7c13", "stop-x", "---"]) {
      await sms.send({ to: "+27821234567", body: "hi", reference });
      expect(sent.userSuppliedId).toMatch(/^[A-Za-z0-9]{1,20}$/);
    }
    expect(bulkSmsReference("5f0c8a1e-3b7d-4c2a-9e61-0d2f4b8a7c13")).toBe("5f0c8a1e3b7d4c2a9e61");
  });
});
