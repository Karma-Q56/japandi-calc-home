/**
 * Labelled on/off switch. A real checkbox with role="switch" so keyboard and
 * screen readers behave like the platform control; the visual track is decoration.
 */
export function Switch({
  checked,
  onChange,
  label,
  hint,
  disabled = false,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
  /** A fuller name for screen readers when the visible label repeats, for example "Monday open". */
  ariaLabel?: string;
}) {
  return (
    <label className={`switch${disabled ? " is-disabled" : ""}`}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        {...(ariaLabel ? { "aria-label": ariaLabel } : {})}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      <span className="switch-text">
        {label}
        {hint ? <small>{hint}</small> : null}
      </span>
    </label>
  );
}
