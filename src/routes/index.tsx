import { createFileRoute } from "@tanstack/react-router";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { Counter } from "@/components/patron/street/Counter";
import { Finale, Shutters, Tickets } from "@/components/patron/street/Ending";
import { StreetHero, Tapes } from "@/components/patron/street/Hero";
import { Street } from "@/components/patron/street/Street";
import streetCss from "@/street.css?url";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Patron: walk the street, fill your card" },
      {
        name: "description",
        content:
          "A stamp card on your phone for local cafes, bakeries and restaurants. No app and no paper. Restaurants use it to bring guests back.",
      },
      { property: "og:title", content: "Patron: walk the street, fill your card" },
      {
        property: "og:description",
        content: "Eat out and earn treats. Run a restaurant and bring guests back.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "stylesheet", href: streetCss }],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <MarketingShell>
      <div className="v3">
        <StreetHero />
        <Tapes />
        <Street />
        <Counter />
        <Tickets />
        <Shutters />
        <Finale />
      </div>
    </MarketingShell>
  );
}
