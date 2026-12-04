import { getPushPublicKeyFn } from "@/server/live-push-fns";

let cached: Promise<string> | null = null;

/**
 * The public push key for the live app. Uses the key baked into the build when there is one,
 * otherwise asks the server once and remembers the answer for this page visit.
 */
export function livePushPublicKey(): Promise<string> {
  const built: string = import.meta.env["VITE_VAPID_PUBLIC_KEY"] ?? "";
  if (built) return Promise.resolve(built);
  cached ??= getPushPublicKeyFn()
    .then((result) => result.key ?? "")
    .catch(() => {
      cached = null;
      return "";
    });
  return cached;
}
