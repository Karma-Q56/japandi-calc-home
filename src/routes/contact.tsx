import { createFileRoute } from "@tanstack/react-router";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { LeadForm } from "@/components/patron/LeadForm";
import { PageHero } from "@/components/patron/site/ui";
import type { LeadKind } from "@/data/types";

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): {
    kind?: LeadKind | undefined;
    quietDay?: string | undefined;
  } => ({
    kind:
      search["kind"] === "diner" || search["kind"] === "other" || search["kind"] === "owner"
        ? search["kind"]
        : undefined,
    quietDay:
      typeof search["quietDay"] === "string" &&
      [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ].includes(search["quietDay"])
        ? search["quietDay"]
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Talk to us | Patron" },
      {
        name: "description",
        content:
          "Tell us about your restaurant. Five short steps, then a real person replies within one working day.",
      },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { kind, quietDay } = Route.useSearch();
  return (
    <MarketingShell back={{ to: "/", label: "Back" }}>
      <PageHero
        tone="lime"
        kicker="Contact"
        title={
          <>
            Tell us about <span className="mk-mark">your place.</span>
          </>
        }
        text="Five short steps. A real person answers within one working day. You sign nothing on the day."
      />
      <LeadForm initialKind={kind ?? "owner"} initialQuietDay={quietDay} />
    </MarketingShell>
  );
}
