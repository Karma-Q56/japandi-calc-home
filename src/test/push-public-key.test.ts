import { afterEach, describe, expect, it, vi } from "vitest";

const getKey = vi.fn();
vi.mock("@/server/live-push-fns", () => ({ getPushPublicKeyFn: () => getKey() }));

describe("livePushPublicKey", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    getKey.mockReset();
  });

  it("uses the key built into the app when there is one", async () => {
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "built-key");
    const { livePushPublicKey } = await import("@/lib/push-public-key");
    expect(await livePushPublicKey()).toBe("built-key");
    expect(getKey).not.toHaveBeenCalled();
  });

  it("asks the server once when the build has no key", async () => {
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "");
    getKey.mockResolvedValue({ key: "server-key" });
    const { livePushPublicKey } = await import("@/lib/push-public-key");
    expect(await livePushPublicKey()).toBe("server-key");
    expect(await livePushPublicKey()).toBe("server-key");
    expect(getKey).toHaveBeenCalledTimes(1);
  });

  it("gives an empty key when the server has none, and tries again next time after a failure", async () => {
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "");
    getKey.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ key: null });
    const { livePushPublicKey } = await import("@/lib/push-public-key");
    expect(await livePushPublicKey()).toBe("");
    expect(await livePushPublicKey()).toBe("");
    expect(getKey).toHaveBeenCalledTimes(2);
  });
});
