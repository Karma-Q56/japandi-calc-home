import { useEffect, useState } from "react";
import { Badge, FormField } from "@/components/patron/dash";
import { connectSmsFn, getSmsSetupFn, sendTestSmsFn } from "@/server/live-ops-sms-fns";
import type { SmsSetupStatus } from "@/server/live-ops-sms";

// The console's SMS setup: is BulkSMS connected, credit left, connect reports and replies,
// and send a test text. Shown above the live SMS outbox.

type Loaded = SmsSetupStatus | { ok: false; message: string } | null;

export function SmsSetupPanel() {
  const [setup, setSetup] = useState<Loaded>(null);
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    setSetup(await getSmsSetupFn().catch(() => ({ ok: false as const, message: "Could not check SMS. Try again." })));
  };

  useEffect(() => {
    void load();
  }, []);

  const connect = async () => {
    setBusy(true);
    setNotice("");
    const result = await connectSmsFn().catch(() => ({ ok: false as const, message: "Could not reach the app. Try again." }));
    setNotice(result.message);
    setBusy(false);
    await load();
  };

  const sendTest = async () => {
    setBusy(true);
    setNotice("");
    const result = await sendTestSmsFn({ data: { phone } }).catch(() => ({
      ok: false as const,
      message: "Could not reach the app. Try again.",
    }));
    setNotice(result.message);
    setBusy(false);
  };

  return (
    <section className="builder-panel" aria-labelledby="sms-setup-heading">
      <h2 id="sms-setup-heading">SMS setup</h2>
      {setup === null && <p>Checking BulkSMS...</p>}
      {setup && !setup.ok && <p role="alert">{setup.message}</p>}
      {setup?.ok && !setup.configured && (
        <p>
          BulkSMS is not connected yet. Add BULKSMS_TOKEN_ID and BULKSMS_TOKEN_SECRET as secrets in GitHub, then run
          the deploy.
        </p>
      )}
      {setup?.ok && setup.configured && (
        <>
          <div className="row-actions">
            <Badge tone="sent">BulkSMS connected</Badge>
            <Badge tone={setup.credits > 0 ? "sent" : undefined}>
              {setup.credits > 0 ? `${setup.credits} credits left` : "No credit left"}
            </Badge>
            <Badge tone={setup.deliveryReports ? "sent" : undefined}>
              {setup.deliveryReports ? "Delivery reports on" : "Delivery reports off"}
            </Badge>
            <Badge tone={setup.replies ? "sent" : undefined}>{setup.replies ? "STOP replies on" : "STOP replies off"}</Badge>
          </div>
          <p>
            {setup.sender
              ? `Texts are sent from "${setup.sender}".`
              : "Texts are sent from a BulkSMS number, because no sender name is set."}
          </p>
          {(!setup.deliveryReports || !setup.replies) && (
            <>
              <p>
                Turn this on so we know when a text arrives, and so a guest who replies STOP is never texted again.
              </p>
              <button type="button" className="builder-primary" disabled={busy} onClick={() => void connect()}>
                Connect SMS reports and replies
              </button>
            </>
          )}
          <div className="builder-fields">
            <FormField label="Send a test SMS to" hint="A South African cellphone number. Uses one credit.">
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="082 123 4567"
              />
            </FormField>
          </div>
          <button
            type="button"
            className="builder-secondary"
            disabled={busy || phone.trim().length < 9}
            onClick={() => void sendTest()}
          >
            Send me a test SMS
          </button>
        </>
      )}
      {notice && (
        <p className="demo-data-note" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
