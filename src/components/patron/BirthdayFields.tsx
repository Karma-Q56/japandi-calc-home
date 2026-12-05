import { MONTH_NAMES } from "@/lib/birthday";

// Day and month pickers for a guest's birthday. Never the year. Same look as the demo join.

export function BirthdayFields({
  day,
  month,
  onDay,
  onMonth,
  hint = "Day and month only, never the year, so we can spoil you on your birthday.",
  label = "Birthday · optional",
}: {
  day: string;
  month: string;
  onDay: (value: string) => void;
  onMonth: (value: string) => void;
  hint?: string;
  /** The small label above the pickers. Empty when a heading already says it. */
  label?: string;
}) {
  return (
    <div className="builder-field" role="group" aria-label="Birthday, day and month">
      {label && <span>{label}</span>}
      <small className="gx-note" style={{ display: "block" }}>
        {hint}
      </small>
      <div className="join-birthday-row">
        <select aria-label="Birthday day" value={day} onChange={(event) => onDay(event.target.value)}>
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, index) => (
            <option key={index + 1} value={index + 1}>
              {index + 1}
            </option>
          ))}
        </select>
        <select aria-label="Birthday month" value={month} onChange={(event) => onMonth(event.target.value)}>
          <option value="">Month</option>
          {MONTH_NAMES.map((monthName, index) => (
            <option key={monthName} value={index + 1}>
              {monthName}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
