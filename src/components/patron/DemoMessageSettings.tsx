import { useState } from "react";
import { api } from "@/api";
import { demoRepo } from "@/data/repo";
import type { Membership } from "@/data/types";
import { enableBrowserPush, disableBrowserPush } from "@/lib/web-push-client";
import { MessageChoicesPanel } from "@/components/patron/MessageChoicesPanel";

/** Demo: one restaurant's message switches and choices, saved in this browser. */
export function DemoMessageSettings({
  membership,
  restaurantName,
}: {
  membership: Membership;
  restaurantName: string;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function setPush(enabled: boolean) {
    setBusy(true);
    try {
      if (enabled) {
        const subscription = await enableBrowserPush(
          import.meta.env["VITE_VAPID_PUBLIC_KEY"] ?? "",
        );
        demoRepo.update((current) => ({
          ...current,
          memberships: current.memberships.map((item) =>
            item.id === membership.id ? { ...item, marketingPush: true } : item,
          ),
          pushSubscriptions: [
            ...current.pushSubscriptions.filter((item) => item.endpoint !== subscription.endpoint),
            {
              id: `push-${crypto.randomUUID()}`,
              customerId: membership.customerId,
              membershipId: membership.id,
              restaurantId: membership.restaurantId,
              endpoint: subscription.endpoint,
              p256dh: subscription.keys.p256dh,
              auth: subscription.keys.auth,
              createdAt: new Date(current.now).toISOString(),
            },
          ],
        }));
        setNotice("Push is on for this place on this device.");
      } else {
        const endpoint = await disableBrowserPush();
        demoRepo.update((current) => ({
          ...current,
          memberships: current.memberships.map((item) =>
            item.id === membership.id ? { ...item, marketingPush: false } : item,
          ),
          pushSubscriptions: current.pushSubscriptions.filter((item) => item.endpoint !== endpoint),
        }));
        setNotice("Push is off for this place.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not change push. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <MessageChoicesPanel
      restaurantName={restaurantName}
      busy={busy}
      sms={{
        on: membership.marketingSms,
        onChange: (next) => {
          const result = api.member.setConsent(membership.id, next);
          setNotice(
            result.ok
              ? next
                ? "SMS is on for this place."
                : "SMS is off for this place."
              : result.error.message,
          );
        },
      }}
      push={{ on: membership.marketingPush, onChange: (next) => void setPush(next) }}
      choices={membership.messageChoices}
      onChoice={(topic, channel, allowed) => {
        const result = api.member.setMessageChoice(membership.id, topic, channel, allowed);
        setNotice(result.ok ? "Saved." : result.error.message);
      }}
      extra={
        notice ? (
          <p className="msg-notice" role="status" aria-live="polite">
            {notice}
          </p>
        ) : null
      }
    />
  );
}
