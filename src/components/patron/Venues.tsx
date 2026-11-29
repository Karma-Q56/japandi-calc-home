import { ArrowRight, MapPin, Stamp } from "lucide-react";
import { createSeed } from "@/data/seed";
import type { Restaurant } from "@/data/types";

/** The venues this preview can show. Live venues appear after a QR scan. */
const DEMO_VENUES: Restaurant[] = createSeed().restaurants.filter(
  (restaurant) => restaurant.status === "active",
);

export function VenueGrid({ venues = DEMO_VENUES }: { venues?: Restaurant[] }) {
  return (
    <div className="diners-venue-grid">
      {venues.map((venue) => (
        <a key={venue.id} className="diners-venue" href={`/r/${venue.slug}`}>
          <span className="diners-venue-mark" aria-hidden>
            {venue.name.slice(0, 1)}
          </span>
          <strong>{venue.name}</strong>
          <small>
            <MapPin size={13} aria-hidden /> {venue.suburb}
          </small>
          <span>
            <Stamp size={13} aria-hidden /> {venue.stampsRequired} stamps to{" "}
            {venue.rewardDescription}
          </span>
        </a>
      ))}
    </div>
  );
}

/** The diner search in the home hero: type a venue name or suburb, open its card. */
