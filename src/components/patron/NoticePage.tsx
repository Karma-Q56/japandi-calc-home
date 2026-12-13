import type { ReactNode } from "react";
import { PatronBrand } from "@/lib/patron-brand";
import { CoffeeArt } from "@/components/patron/site/art";

/**
 * A short notice in reTable's look: page not found, offline, an expired link and
 * similar. One centred card with a small drawing, the message and a way back.
 */
export function NoticePage({
  title,
  text,
  art,
  actions,
}: {
  title: ReactNode;
  text: ReactNode;
  art?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <main className="notice-page">
      <div className="notice-card">
        <PatronBrand className="wordmark notice-brand" />
        <span className="notice-art" aria-hidden="true">
          {art ?? <CoffeeArt />}
        </span>
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="notice-actions">
          {actions ?? (
            <a className="builder-primary" href="/">
              Back to reTable
            </a>
          )}
        </div>
      </div>
    </main>
  );
}
