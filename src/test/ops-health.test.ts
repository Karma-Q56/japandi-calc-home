import { describe, expect, it } from "vitest";
import {
  activityLabel,
  actorLabel,
  changeAgainst,
  consoleTodos,
  healthFlags,
  healthScore,
  type RestaurantHealthInput,
} from "@/lib/ops-health";

const NOW = Date.parse("2026-06-15T10:00:00Z");
const DAY = 86_400_000;
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();

const healthy: RestaurantHealthInput = {
  status: "active",
  plan: "managed",
  createdAt: ago(120),
  guests: 140,
  visits30: 60,
  visitsPrev30: 55,
  lastVisitAt: ago(1),
  campaigns30: 2,
  autoRunning: 1,
  smsAutomations: 1,
  creditCents: 15_000,
  subscriptionState: "active",
  billingPaused: false,
  ownerLastSignIn: ago(3),
};

const keys = (input: Partial<RestaurantHealthInput>) => healthFlags({ ...healthy, ...input }, NOW).map((flag) => flag.key);

describe("restaurant health flags", () => {
  it("leaves a healthy restaurant alone", () => {
    expect(keys({})).toEqual([]);
  });

  it("flags no visits for 14 days, but not for a brand new restaurant", () => {
    expect(keys({ lastVisitAt: ago(15) })).toContain("no_visits");
    expect(keys({ lastVisitAt: null, createdAt: ago(5), guests: 0 })).not.toContain("no_visits");
  });

  it("flags a drop of 30% or more only when there were at least 10 visits before", () => {
    expect(keys({ visits30: 20, visitsPrev30: 40 })).toContain("visits_down");
    expect(healthFlags({ ...healthy, visits30: 20, visitsPrev30: 40 }, NOW)[0]!.label).toBe("Visits down 50%");
    expect(keys({ visits30: 30, visitsPrev30: 40 })).not.toContain("visits_down");
    expect(keys({ visits30: 2, visitsPrev30: 8 })).not.toContain("visits_down");
  });

  it("flags Growth restaurants that send nothing, never Starter", () => {
    expect(keys({ campaigns30: 0, autoRunning: 0 })).toContain("no_marketing");
    expect(keys({ campaigns30: 0, autoRunning: 0, plan: "starter" })).not.toContain("no_marketing");
  });

  it("flags payments, low credit with text automations, and an owner who stopped signing in", () => {
    expect(keys({ subscriptionState: "past_due" })).toContain("payment");
    expect(keys({ billingPaused: true })).toContain("payment");
    expect(keys({ creditCents: 500 })).toContain("credit");
    expect(keys({ creditCents: 500, smsAutomations: 0 })).not.toContain("credit");
    expect(keys({ ownerLastSignIn: ago(30) })).toContain("owner_away");
    expect(keys({ ownerLastSignIn: null })).toContain("owner_away");
  });

  it("flags a draft that never went live after a week, and nothing for a closed restaurant", () => {
    expect(keys({ status: "draft", createdAt: ago(10) })).toEqual(["not_live"]);
    expect(keys({ status: "draft", createdAt: ago(3) })).toEqual([]);
    expect(keys({ status: "closed", lastVisitAt: ago(90), billingPaused: true })).toEqual([]);
  });

  it("scores urgent flags higher", () => {
    const urgent = healthFlags({ ...healthy, lastVisitAt: ago(20) }, NOW);
    const mild = healthFlags({ ...healthy, ownerLastSignIn: ago(30) }, NOW);
    expect(healthScore(urgent)).toBeGreaterThan(healthScore(mild));
  });
});

describe("plain words in the console", () => {
  it("compares with the 30 days before", () => {
    expect(changeAgainst(12, 10)).toBe("+20%");
    expect(changeAgainst(5, 10)).toBe("-50%");
    expect(changeAgainst(10, 10)).toBe("Same");
    expect(changeAgainst(4, 0)).toBe("New");
    expect(changeAgainst(0, 0)).toBe("No change");
  });

  it("never shows a raw log code", () => {
    expect(activityLabel("support_started")).toBe("reTable's team started working in the account");
    expect(activityLabel("some_new_thing")).toBe("Some new thing");
    expect(activityLabel("campaign.redeemed")).toBe("A campaign code was used at the till");
    expect(actorLabel("support")).toBe("reTable's team");
    expect(actorLabel("weird")).toBe("Someone");
  });

  it("lists urgent jobs first and nothing when all is done", () => {
    const quiet = {
      pastDue: 0,
      bulkSmsCredits: 5000,
      attempted7: 100,
      failed7: 1,
      pendingTopups: 0,
      awaitingApproval: 0,
      openInvoices: 0,
      openInvoicesCents: 0,
      openSupport: 0,
    };
    expect(consoleTodos(quiet)).toEqual([]);
    const busy = consoleTodos({ ...quiet, pendingTopups: 2, bulkSmsCredits: 50 });
    expect(busy.map((todo) => todo.key)).toEqual(["bulksms", "topups"]);
    expect(busy[1]!.text).toBe("2 top ups are waiting for you to check the payment");
  });
});
