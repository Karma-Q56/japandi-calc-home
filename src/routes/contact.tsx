import { createFileRoute } from "@tanstack/react-router";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { plans } from "@/lib/patron";
import { LeadForm } from "@/components/patron/LeadForm";
import type { LeadKind } from "@/data/types";

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): {
    kind?: LeadKind | undefined;
    quietDay?: string | undefined;
    plan?: string | undefined;
  } => ({
    plan: plans.find((item) => item.name === search["plan"])?.name,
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
      { title: "Talk to us | reTable" },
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
  const { kind, quietDay, plan } = Route.useSearch();
  return (
    <MarketingShell back={{ to: "/", label: "Back" }}>
      <LeadForm
        initialKind={kind ?? "owner"}
        initialQuietDay={quietDay}
        initialPlan={plan}
        asTitle
      />
    </MarketingShell>
  );
}
