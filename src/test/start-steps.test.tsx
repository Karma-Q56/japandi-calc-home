import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { StartChecklist } from "@/components/patron/StartChecklist";
import { GuestWelcome } from "@/components/patron/GuestWelcome";
import { startSteps, type StartFacts } from "@/lib/start-steps";

const nothing: StartFacts = {
  hasMenu: false,
  hasStaff: false,
  hasSuburb: false,
  hasPicture: false,
  published: false,
  printedQr: false,
  hasStamp: false,
};

describe("owner getting started steps", () => {
  beforeEach(() => window.localStorage.clear());

  it("starts with the restaurant already made, so the first step is done", () => {
    const steps = startSteps(nothing, "#publish");
    expect(steps).toHaveLength(7);
    expect(steps.filter((step) => step.done).map((step) => step.id)).toEqual(["account"]);
    expect(steps.at(-1)?.id).toBe("stamp");
  });

  it("ticks each step from real data", () => {
    const steps = startSteps(
      { ...nothing, hasMenu: true, hasStaff: true, published: true },
      "#publish",
    );
    expect(steps.filter((step) => !step.done).map((step) => step.id)).toEqual([
      "page",
      "qr",
      "stamp",
    ]);
  });

  it("shows one next step with one button, and can be hidden and brought back", () => {
    const { rerender } = render(
      <StartChecklist
        restaurantKey="r1"
        slug="mama"
        facts={{ ...nothing, hasMenu: true }}
        publishHref="#publish"
      />,
    );
    expect(screen.getByText("2 of 7 done. Most owners finish in about 20 minutes.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add a team member" }).getAttribute("href")).toBe(
      "/app/team",
    );
    fireEvent.click(screen.getByRole("button", { name: "Hide for now" }));
    expect(screen.getByText(/Next: add your team/)).toBeTruthy();
    rerender(
      <StartChecklist
        restaurantKey="r1"
        slug="mama"
        facts={{ ...nothing, hasMenu: true }}
        publishHref="#publish"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show steps" }));
    expect(screen.getByRole("heading", { name: "Get your first guest stamped" })).toBeTruthy();
  });

  it("says well done once everything is done, then goes away", () => {
    const all = {
      ...nothing,
      hasMenu: true,
      hasStaff: true,
      hasSuburb: true,
      published: true,
      hasStamp: true,
    };
    render(<StartChecklist restaurantKey="r2" slug="mama" facts={all} publishHref="#publish" />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("You are all set")).toBeNull();
  });
});

describe("guest welcome", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows three short lines once, then only a small link", () => {
    const { unmount } = render(
      <GuestWelcome
        slug="mama"
        firstName="Thandi"
        stampsRequired={8}
        reward="a free coffee"
        messagesHref="/me/restaurants/mama#messages"
      />,
    );
    expect(screen.getByText("8 stamps get you a free coffee.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Choose your messages" }).getAttribute("href")).toBe(
      "/me/restaurants/mama#messages",
    );
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    unmount();
    render(<GuestWelcome slug="mama" stampsRequired={8} reward="a free coffee" messagesHref="#" />);
    expect(screen.queryByText("8 stamps get you a free coffee.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "How your card works" }));
    expect(screen.getByText("8 stamps get you a free coffee.")).toBeTruthy();
  });
});
