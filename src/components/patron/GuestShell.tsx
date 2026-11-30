import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { CreditCard, LogOut, MapPin, UserRound } from "lucide-react";
import { signOut } from "@/lib/sign-out";
import { PatronBrand } from "@/lib/patron-brand";
import type { Theme } from "@/data/types";
import { BackLink } from "@/components/patron/BackLink";
import { VenueMark } from "@/components/patron/kit";
import { venueName } from "@/lib/venue-name";

export function GuestShell({
  children,
  back,
  title,
  venue,
  live = false,
}: {
  children: ReactNode;
  back?: { to: string; label: string };
  title?: string;
  venue?: { name: string; theme?: Theme };
  /** Live guests have only their cards so far, so the other tabs would lead nowhere. */
  live?: boolean;
}) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const onCards = path === "/me" || path.endsWith("/card");
  const onRestaurants = path.startsWith("/me/restaurants");
  const onMe = path === "/me/settings";
  return (
    <div className="gx">
      <header className="gx-top">
        <div className="gx-identity">
          <PatronBrand className="gx-brand-wordmark" href={live ? "/me" : "/"} />
          {venue ? (
            <span className="gx-venue">
              <VenueMark
                name={venueName(venue.name)}
                size="sm"
                {...(venue.theme ? { theme: venue.theme } : {})}
              />
              <span className="gx-identity-copy">
                <strong>{venueName(venue.name)}</strong>
                <small>Loyalty card</small>
              </span>
            </span>
          ) : null}
        </div>
        <div className="gx-header-actions">
          {back ? <BackLink to={back.to} label={back.label} className="gx-back" /> : null}
          {title && (
            <span className="gx-title" title={title}>
              {title}
            </span>
          )}
          <button
            type="button"
            className="gx-signout"
            onClick={() => void signOut(live ? "live" : "demo")}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>
      <main className="gx-body">{children}</main>
      {!live && (
        <nav className="gx-tabs" aria-label="Guest sections">
          <Link to="/me" className={`gx-tab${onCards ? " is-active" : ""}`}>
            <CreditCard /> Cards
          </Link>
          <Link to="/me/restaurants" className={`gx-tab${onRestaurants ? " is-active" : ""}`}>
            <MapPin /> Restaurants
          </Link>
          <Link to="/me/settings" className={`gx-tab${onMe ? " is-active" : ""}`}>
            <UserRound /> Me
          </Link>
        </nav>
      )}
    </div>
  );
}
