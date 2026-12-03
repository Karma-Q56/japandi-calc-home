import { useEffect, useRef } from "react";
import { MessageSquare, Phone, X } from "lucide-react";
import { ConfirmDialog } from "@/components/patron/dash";

/**
 * One guest at a glance, opened from the guest list: name, three numbers, how to reach them and a
 * way into the full profile. The page behind dims; Escape, the close button or a tap outside closes it.
 */
export function GuestDrawer({
  name,
  since,
  stats,
  phone,
  phoneShown,
  onTogglePhone,
  smsOn,
  onWithdraw,
  profileHref,
  onClose,
}: {
  name: string;
  since: string;
  stats: { value: string; label: string }[];
  phone: string;
  phoneShown: boolean;
  onTogglePhone: () => void;
  smsOn: boolean;
  onWithdraw: () => void;
  profileHref: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const initials = name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <div className="guest-drawer-scrim" aria-hidden="true" onClick={onClose} />
      <aside className="guest-drawer" role="dialog" aria-modal="true" aria-labelledby="guest-drawer-name">
        <header className="guest-drawer-head">
          <span className="guest-drawer-face" aria-hidden="true">
            {initials}
          </span>
          <span className="guest-drawer-title">
            <h2 id="guest-drawer-name">{name}</h2>
            <small>Member since {since}</small>
          </span>
          <button
            ref={closeRef}
            type="button"
            className="guest-drawer-close"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="guest-drawer-stats">
          {stats.map((stat) => (
            <span key={stat.label}>
              <strong>{stat.value}</strong>
              <small>{stat.label}</small>
            </span>
          ))}
        </div>

        <section className="guest-drawer-section" aria-label="How to reach them">
          <h3>How to reach them</h3>
          <div className="guest-drawer-line">
            <Phone size={18} aria-hidden="true" />
            <span>
              <small>Phone</small>
              <strong>{phone}</strong>
            </span>
            <button type="button" className="builder-secondary" onClick={onTogglePhone}>
              {phoneShown ? "Hide phone" : "Show phone"}
            </button>
          </div>
          <div className="guest-drawer-line">
            <MessageSquare size={18} aria-hidden="true" />
            <span>
              <small>SMS offers</small>
              <strong className={smsOn ? "is-good" : "is-off"}>{smsOn ? "Said yes" : "No consent"}</strong>
            </span>
            {smsOn && (
              <ConfirmDialog
                label="Stop SMS"
                question={`Stop sending SMS offers to ${name}? Only they can turn SMS on again.`}
                confirmLabel="Yes, stop SMS"
                buttonClass="builder-secondary is-danger"
                onConfirm={onWithdraw}
              />
            )}
          </div>
        </section>

        <footer className="guest-drawer-foot">
          <a className="builder-primary" href={profileHref}>
            Open full profile
          </a>
        </footer>
      </aside>
    </>
  );
}
