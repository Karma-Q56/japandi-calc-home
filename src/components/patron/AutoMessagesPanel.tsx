import { useEffect, useState } from "react";
import { Badge, ConfirmDialog, FormField } from "@/components/patron/dash";
import { Switch } from "@/components/patron/Switch";
import {
  ALMOST_REMAINING_CHOICES,
  AUTO_BODY_MAX,
  AUTO_CHANNEL_CHOICES,
  AUTO_KINDS,
  AUTO_NAME_MAX,
  AUTO_PRESETS,
  DAY_CHOICES,
  TRIGGERS,
  autoMessageProblem,
  blankAutoMessage,
  runningLine,
  withKind,
  type AutoChannel,
  type AutoKind,
  type AutoMessageSettings,
} from "@/lib/auto-messages";
import { deleteAutoMessageFn, getAutoMessagesFn, saveAutoMessageFn } from "@/server/live-auto-messages-fns";

// Automatic messages on the Campaigns page: the restaurant's own list. Start from a ready-made
// message or from scratch, change every word, and switch them on within the plan's limit.
// Live: loads and saves through the server. Demo: the same screen, kept on this page only.

type Row = AutoMessageSettings & { key: string };

const DEMO_ALLOWED = 3;
let nextKey = 1;
const keyed = (settings: AutoMessageSettings): Row => ({ ...settings, key: settings.id ?? `new-${nextKey++}` });

export function AutoMessagesPanel({ live }: { live: boolean }) {
  const [rows, setRows] = useState<Row[]>(() => (live ? [] : [keyed({ ...AUTO_PRESETS[0]!, id: "demo-1" })]));
  const [allowed, setAllowed] = useState(live ? 0 : DEMO_ALLOWED);
  const [loaded, setLoaded] = useState(!live);
  const [loadError, setLoadError] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    void getAutoMessagesFn()
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setRows(result.messages.map(keyed));
          setAllowed(result.allowed);
        } else setLoadError(result.message);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Could not load your automatic messages. Refresh to try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [live]);

  const running = rows.filter((row) => row.enabled && row.id !== null).length;

  const add = (settings: AutoMessageSettings) => {
    const row = keyed({ ...settings, id: null, enabled: false });
    setRows((all) => [...all, row]);
    setOpenKey(row.key);
  };

  return (
    <section className="builder-panel" aria-labelledby="auto-heading">
      <h2 id="auto-heading">Automatic messages</h2>
      <p>
        Switch one on once and it sends itself at 10:00 to the guests it fits. Write your own, or start from one of
        ours. Guests who said no to messages never get them, and texts use your credit like any campaign.
      </p>
      {loadError && <p role="alert">{loadError}</p>}
      {loaded && (
        <p className="demo-data-note">
          {runningLine(running, allowed)}
          {allowed === 0 && (
            <>
              {" "}
              You can write them now and switch them on after you change your plan on the{" "}
              <a href="/app/billing">Billing page</a>.
            </>
          )}
        </p>
      )}

      {rows.length > 0 && (
        <div className="auto-list">
          {rows.map((row) => (
            <AutoMessageCard
              key={row.key}
              live={live}
              row={row}
              open={openKey === row.key}
              canSwitchOn={allowed > 0 && (row.enabled || running < allowed)}
              limitNote={
                allowed === 0
                  ? "Switching on comes with Growth and Done for you. You can save it now."
                  : `${running} of ${allowed} are running. Switch one off to use this one, or save it for later.`
              }
              onToggleOpen={() => setOpenKey((current) => (current === row.key ? null : row.key))}
              onSaved={(next, message) => {
                setRows((all) => all.map((item) => (item.key === row.key ? { ...next, key: row.key } : item)));
                setOpenKey(null);
                setStatus(message);
              }}
              onDeleted={(message) => {
                setRows((all) => all.filter((item) => item.key !== row.key));
                setStatus(message);
              }}
            />
          ))}
        </div>
      )}

      {status && (
        <p className="demo-data-note" role="status">
          {status}
        </p>
      )}

      <div className="auto-add">
        <h3>Add an automatic message</h3>
        <div className="row-actions">
          {AUTO_PRESETS.map((preset) => (
            <button key={preset.kind} type="button" className="builder-secondary" onClick={() => add(preset)}>
              {preset.name}
            </button>
          ))}
          <button type="button" className="builder-secondary" onClick={() => add(blankAutoMessage())}>
            Start from scratch
          </button>
        </div>
      </div>
    </section>
  );
}

function AutoMessageCard({
  live,
  row,
  open,
  canSwitchOn,
  limitNote,
  onToggleOpen,
  onSaved,
  onDeleted,
}: {
  live: boolean;
  row: Row;
  open: boolean;
  canSwitchOn: boolean;
  /** Why it cannot be switched on, when it cannot. */
  limitNote: string;
  onToggleOpen: () => void;
  onSaved: (next: AutoMessageSettings, message: string) => void;
  onDeleted: (message: string) => void;
}) {
  const [draft, setDraft] = useState<AutoMessageSettings>(row);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const isNew = row.id === null;

  useEffect(() => setDraft(row), [row]);

  const change = (next: Partial<AutoMessageSettings>) => {
    setDraft((current) => ({ ...current, ...next }));
    setNotice("");
  };

  const save = async () => {
    const problem = autoMessageProblem(draft);
    if (problem) return setNotice(problem);
    if (!live) {
      onSaved({ ...draft, id: draft.id ?? `demo-${row.key}` }, "Kept for this demo. Nothing is sent in the demo.");
      return;
    }
    setBusy(true);
    const result = await saveAutoMessageFn({ data: draft }).catch(() => ({
      ok: false as const,
      message: "That was not saved. Try again.",
    }));
    setBusy(false);
    if (result.ok) onSaved({ ...draft, id: result.id }, result.message);
    else setNotice(result.message);
  };

  const remove = async () => {
    if (isNew || !live) return onDeleted(isNew ? "" : `${row.name} is deleted.`);
    setBusy(true);
    const result = await deleteAutoMessageFn({ data: { id: row.id! } }).catch(() => ({
      ok: false as const,
      message: "That was not deleted. Try again.",
    }));
    setBusy(false);
    if (result.ok) onDeleted(`${row.name} is deleted. Guests will not get it any more.`);
    else setNotice(result.message);
  };

  const id = `auto-${row.key}`;
  const dayChoices = DAY_CHOICES[draft.kind];
  return (
    <article className="auto-card" aria-labelledby={`${id}-title`}>
      <div className="auto-card-head">
        <h3 id={`${id}-title`}>{row.name.trim() || "New automatic message"}</h3>
        <Badge tone={row.enabled && !isNew ? "sent" : undefined}>{row.enabled && !isNew ? "On" : "Off"}</Badge>
      </div>
      <p>{TRIGGERS[row.kind].when(row)}</p>
      {!open && (
        <button type="button" className="builder-secondary" onClick={onToggleOpen}>
          Edit {row.name.trim() || "message"}
        </button>
      )}
      {open && (
        <>
          <Switch
            checked={draft.enabled}
            disabled={!draft.enabled && !canSwitchOn}
            onChange={(enabled) => change({ enabled })}
            label={draft.enabled ? "On" : "Off"}
            ariaLabel={`${draft.name.trim() || "This message"} on`}
          />
          {!draft.enabled && !canSwitchOn && (
            <p className="demo-data-note">
              {limitNote}
            </p>
          )}
          <div className="builder-fields">
            <FormField label="Name" hint="Only you see this.">
              <input value={draft.name} maxLength={AUTO_NAME_MAX} onChange={(event) => change({ name: event.target.value })} />
            </FormField>
            <FormField label="When it goes out">
              <select value={draft.kind} onChange={(event) => setDraft((current) => withKind(current, event.target.value as AutoKind))}>
                {AUTO_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {TRIGGERS[kind].label}
                  </option>
                ))}
              </select>
            </FormField>
            {dayChoices && (
              <FormField label="After how long">
                <select value={draft.days} onChange={(event) => change({ days: Number(event.target.value) })}>
                  {dayChoices.map((days) => (
                    <option key={days} value={days}>
                      {days} {days === 1 ? "day" : "days"}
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
              <textarea
                rows={3}
                value={draft.body}
                maxLength={AUTO_BODY_MAX}
                placeholder="Write it the way you would say it to a regular."
                onChange={(event) => change({ body: event.target.value })}
              />
            </FormField>
          </div>
          <div className="row-actions">
            <button type="button" className="builder-secondary" disabled={busy} onClick={() => void save()}>
              Save {draft.name.trim() || "message"}
            </button>
            {isNew ? (
              <button type="button" className="builder-secondary" onClick={() => onDeleted("")}>
                Cancel
              </button>
            ) : (
              <>
                <button type="button" className="builder-secondary" onClick={onToggleOpen}>
                  Close
                </button>
                <ConfirmDialog
                  label="Delete"
                  question={`Delete ${row.name}? Guests will not get it any more.`}
                  confirmLabel="Yes, delete it"
                  buttonClass="builder-secondary"
                  disabled={busy}
                  onConfirm={() => void remove()}
                />
              </>
            )}
          </div>
        </>
      )}
      {notice && (
        <p className="field-error" role="alert">
          {notice}
        </p>
      )}
    </article>
  );
}
