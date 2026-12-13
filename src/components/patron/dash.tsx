/**
 * Shared dashboard building blocks for the owner dashboard, diner app,
 * staff till and reTable admin. Everything sits on the same global tokens
 * (cream, terracotta) and the builder-*, stat-*, restaurant-table and
 * status-pill styles in src/ui.css, so pages stay consistent.
 */
import { useState, type ReactNode } from "react";
import { Badge as KitBadge, Button, EmptyState as KitEmptyState, LoadingState } from "./kit";

export { LoadingState };

/* ------------------------------------------------------------------ header */

export function PageHeader(props: {
  eyebrow: string;
  title: string;
  intro?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    // A div, not <header>: dashboard shells already own the one page header.
    <div className="dash-header pk-page-header">
      <p className="eyebrow">
        <span className="eyebrow-line" />
        {props.eyebrow}
      </p>
      <h1>{props.title}</h1>
      {props.intro != null && props.intro !== "" ? (
        <p className="demo-intro">{props.intro}</p>
      ) : null}
      {props.actions ? <div className="page-actions">{props.actions}</div> : null}
    </div>
  );
}

/* --------------------------------------------------------------- stat card */

export function StatCard(props: {
  value: ReactNode;
  label: string;
  hint?: string | undefined;
  href?: string | undefined;
  tone?: "good" | "bad" | undefined;
}) {
  const className = `stat-card pk-stat${props.tone ? ` is-${props.tone}` : ""}`;
  const body = (
    <>
      <strong className="pk-stat-value">{props.value}</strong>
      <span className="pk-stat-label">{props.label}</span>
      {props.hint ? <small className="pk-stat-change">{props.hint}</small> : null}
    </>
  );
  return props.href ? (
    <a className={className} href={props.href} title={props.hint}>
      {body}
    </a>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function StatGrid(props: { children: ReactNode; dense?: boolean }) {
  return (
    <div className={`stat-grid pk-stat-grid${props.dense ? " stat-grid--three" : ""}`}>
      {props.children}
    </div>
  );
}

/** One helper line under a field or heading. The only small-text style on owner screens. */
export function Helper(props: { children: ReactNode }) {
  return <span className="builder-hint pk-helper">{props.children}</span>;
}

/* ------------------------------------------------------------------- badge */

/** Status badge on the shared .status-pill pill. data-s picks the colour. */
export function Badge(props: { tone?: "sent" | "active" | undefined; children: ReactNode }) {
  return (
    <KitBadge tone={props.tone === "sent" ? "success" : props.tone === "active" ? "accent" : "neutral"}>
      {props.children}
    </KitBadge>
  );
}

/* -------------------------------------------------------------- data table */

export interface DataTableColumn<Row> {
  key: string;
  header: string;
  cell: (row: Row) => ReactNode;
}

/**
 * Responsive data table on the shared .restaurant-table styles. On phones
 * the rows stack into cards, so the first column should carry the name.
 */
export function DataTable<Row>(props: {
  columns: Array<DataTableColumn<Row>>;
  rows: Row[];
  caption: string;
}) {
  return (
    <div className="restaurant-table-wrap">
      <table className="restaurant-table">
        <caption className="sr-only">{props.caption}</caption>
        <thead>
          <tr>
            {props.columns.map((column) => (
              <th key={column.key} scope="col">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((row, index) => (
            <tr key={index}>
              {props.columns.map((column) => (
                <td key={column.key} data-label={column.header}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------- empty state */

export function EmptyState(props: { title: string; hint?: string; action?: ReactNode }) {
  return <KitEmptyState title={props.title} hint={props.hint} action={props.action} />;
}

/* -------------------------------------------------------------- form field */

/** Label plus optional helper line, on the shared .builder-field styles. */
export function FormField(props: {
  label: string;
  hint?: string;
  /** Take the whole row, for a sentence or more. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={`builder-field pk-field${props.wide ? " is-wide" : ""}`}>
      {props.label}
      {props.children}
      {props.hint ? <Helper>{props.hint}</Helper> : null}
    </label>
  );
}

/* ---------------------------------------------------------- confirm dialog */

/** Destructive or expensive actions confirm in place. No changes until Yes. */
export function ConfirmDialog(props: {
  label: string;
  question: string;
  confirmLabel?: string;
  buttonClass?: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        className={props.buttonClass ?? "guest-back"}
        disabled={props.disabled === true}
        onClick={() => setOpen(true)}
      >
        {props.label}
      </button>
    );
  }
  return (
    <span className="dash-confirm" role="alertdialog" aria-label={props.question}>
      <span>{props.question}</span>
      <Button
        type="button"
        variant="primary"
        disabled={props.disabled === true}
        onClick={() => {
          setOpen(false);
          props.onConfirm();
        }}
      >
        {props.confirmLabel ?? "Yes"}
      </Button>
      <Button type="button" variant="quiet" onClick={() => setOpen(false)}>
        No
      </Button>
    </span>
  );
}

/* ----------------------------------------------------------- preview banner */

/** Shown wherever a guest-facing thing is only being looked at, not sent. */
export function PreviewBanner(props: { children?: ReactNode }) {
  return <p className="preview-banner" role="status">{props.children ?? "Preview only. Nothing was sent."}</p>;
}
