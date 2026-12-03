import { Switch } from "@/components/patron/Switch";

export type TimeInput = { open: string; close: string } | null;

/** One day's opening hours: open or closed, and the times when open. */
export function TimeEditor({
  span,
  day,
  onChange,
}: {
  span: TimeInput;
  day: string;
  onChange: (next: TimeInput) => void;
}) {
  const closed = span === null;
  return (
    <div className={`hours-row${closed ? " is-closed" : ""}`} key={day}>
      <strong className="hours-day">{day}</strong>
      <Switch
        label={closed ? "Closed" : "Open"}
        ariaLabel={`Open on ${day}`}
        checked={!closed}
        onChange={(open) => onChange(open ? { open: "07:00", close: "16:00" } : null)}
      />
      <label className="hours-time">
        <span>Opens</span>
        <input
          type="time"
          value={span?.open ?? ""}
          aria-label={`${day} opening time`}
          disabled={closed}
          onChange={(event) => onChange({ open: event.target.value, close: span?.close ?? "" })}
        />
      </label>
      <label className="hours-time">
        <span>Closes</span>
        <input
          type="time"
          value={span?.close ?? ""}
          aria-label={`${day} closing time`}
          disabled={closed}
          onChange={(event) => onChange({ close: event.target.value, open: span?.open ?? "" })}
        />
      </label>
    </div>
  );
}
