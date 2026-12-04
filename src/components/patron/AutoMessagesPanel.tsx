import { useEffect, useState } from "react";
import { FormField } from "@/components/patron/dash";
import { Switch } from "@/components/patron/Switch";
import {
  ALMOST_REMAINING_CHOICES,
  AUTO_BODY_MAX,
  AUTO_CHANNEL_CHOICES,
  AUTO_COPY,
  AUTO_KINDS,
  MISS_YOU_DAY_CHOICES,
  autoMessageProblem,
  withAutoDefaults,
  type AutoChannel,
  type AutoMessageSettings,
} from "@/lib/auto-messages";
import { getAutoMessagesFn, saveAutoMessageFn } from "@/server/live-auto-messages-fns";

// Automatic messages on the Campaigns page. Live: loads and saves through the server.
// Demo: the same cards, kept on this page only, and nothing is sent.

export function AutoMessagesPanel({ live }: { live: boolean }) {
  const [messages, setMessages] = useState<AutoMessageSettings[]>(() => withAutoDefaults({}));
  const [loadError, setLoadError] = useState("");
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    void getAutoMessagesFn()
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setMessages(result.messages);
          setLocked(result.locked);
        }
        else setLoadError(result.message);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Could not load your automatic messages. Refresh to try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [live]);

  return (
    <section className="builder-panel" aria-labelledby="auto-heading">
      <h2 id="auto-heading">Automatic messages</h2>
      <p>
        Switch one on once and it sends itself at 10:00 to the guests it fits. Guests who said no to messages never get
        them, and texts use your credit like any campaign.
      </p>
      {loadError && <p role="alert">{loadError}</p>}
      {locked && (
        <p className="demo-data-note">
          Automatic messages come with Growth and Done for you. You can write them now and switch them on after you
          change your plan on the <a href="/app/billing">Billing page</a>.
        </p>
      )}
      <div className="auto-list">
        {AUTO_KINDS.map((kind) => {
          const settings = messages.find((item) => item.kind === kind);
          if (!settings) return null;
          return (
            <AutoMessageCard
              key={kind}
              live={live}
              locked={locked}
              initial={settings}
              onSaved={(next) => setMessages((all) => all.map((item) => (item.kind === kind ? next : item)))}
            />
          );
        })}
      </div>
    </section>
  );
}

function AutoMessageCard({
  live,
  locked,
  initial,
  onSaved,
}: {
  live: boolean;
  locked: boolean;
  initial: AutoMessageSettings;
  onSaved: (next: AutoMessageSettings) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const copy = AUTO_COPY[draft.kind];

  useEffect(() => setDraft(initial), [initial]);

  const change = (next: Partial<AutoMessageSettings>) => {
    setDraft((current) => ({ ...current, ...next }));
    setNotice("");
  };

  const save = async () => {
    const problem = autoMessageProblem(draft);
    if (problem) {
      setNotice(problem);
      return;
    }
    if (!live) {
      onSaved(draft);
      setNotice("Kept for this demo. Nothing is sent in the demo.");
      return;
    }
    setBusy(true);
    const result = await saveAutoMessageFn({ data: draft }).catch(() => ({
      ok: false as const,
      message: "That was not saved. Try again.",
    }));
    setBusy(false);
    setNotice(result.message);
    if (result.ok) onSaved(draft);
  };

  const id = `auto-${draft.kind}`;
  return (
    <article className="auto-card" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>{copy.title}</h3>
      <p>{copy.when}</p>
      <Switch
        checked={draft.enabled}
        disabled={locked && !draft.enabled}
        onChange={(enabled) => change({ enabled })}
        label={draft.enabled ? "On" : "Off"}
        ariaLabel={`${copy.title} on`}
      />
      <div className="builder-fields">
        {draft.kind === "miss_you" && (
          <FormField label="After how long">
            <select value={draft.days} onChange={(event) => change({ days: Number(event.target.value) })}>
              {MISS_YOU_DAY_CHOICES.map((days) => (
                <option key={days} value={days}>
                  {days} days without a visit
                </option>
              ))}
            </select>
          </FormField>
        )}
        {draft.kind === "almost_reward" && (
          <FormField label="How close">
            <select value={draft.remaining} onChange={(event) => change({ remaining: Number(event.target.value) })}>
              {ALMOST_REMAINING_CHOICES.map((remaining) => (
                <option key={remaining} value={remaining}>
                  {remaining} {remaining === 1 ? "stamp" : "stamps"} to go
                </option>
              ))}
            </select>
          </FormField>
        )}
        <FormField label="Send as">
          <select value={draft.channel} onChange={(event) => change({ channel: event.target.value as AutoChannel })}>
            {AUTO_CHANNEL_CHOICES.map((choice) => (
              <option key={choice.channel} value={choice.channel}>
                {choice.label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Message"
          wide
          hint={`${draft.body.length} of ${AUTO_BODY_MAX} characters. {first_name} becomes the guest's name. Your restaurant's name and the STOP line are added to texts for you.`}
        >
          <textarea rows={3} value={draft.body} maxLength={AUTO_BODY_MAX} onChange={(event) => change({ body: event.target.value })} />
        </FormField>
      </div>
      <button type="button" className="builder-secondary" disabled={busy} onClick={() => void save()}>
        Save {copy.title.toLowerCase()}
      </button>
      {notice && (
        <p className="demo-data-note" role="status">
          {notice}
        </p>
      )}
    </article>
  );
}
