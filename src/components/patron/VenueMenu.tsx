import { useState } from "react";
import { formatRand } from "@/lib/money";

export type VenueMenuSection = {
  id: string;
  name: string;
  items: { id: string; name: string; description?: string | null | undefined; priceCents?: number | null | undefined }[];
};

/**
 * The menu on a restaurant's public page. On a phone guests pick one part of the menu at a time
 * (Coffee, Breakfast, ...), so the page does not turn into one long list. On a computer every part
 * shows, each in its own box.
 */
export function VenueMenu({ sections }: { sections: VenueMenuSection[] }) {
  const shown = sections.filter((section) => section.items.length > 0);
  const [active, setActive] = useState(shown[0]?.id ?? "");
  if (shown.length === 0) return null;
  const current = shown.some((section) => section.id === active) ? active : shown[0]!.id;
  return (
    <div className="vn-menu-book">
      {shown.length > 1 && (
        <div className="vn-menu-tabs" role="group" aria-label="Parts of the menu">
          {shown.map((section) => (
            <button
              key={section.id}
              className="vn-menu-tab"
              type="button"
              aria-pressed={section.id === current}
              onClick={() => setActive(section.id)}
            >
              {section.name}
            </button>
          ))}
        </div>
      )}
      {shown.map((section) => (
        <div
          className={`vn-menu-section${section.id === current ? " is-current" : ""}`}
          key={section.id}
        >
          <div className="vn-menu-heading">
            <h2>{section.name}</h2>
            <span>
              {section.items.length} item{section.items.length === 1 ? "" : "s"}
            </span>
          </div>
          <ul>
            {section.items.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.name}</strong>
                  {item.description && <small>{item.description}</small>}
                </span>
                {item.priceCents != null && item.priceCents > 0 && <b>{formatRand(item.priceCents)}</b>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
