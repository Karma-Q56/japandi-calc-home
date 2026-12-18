import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PLAN_RULES, firstPlanWith, lockedMessage, planRules } from "@/config/plan-rules";
import { compareRows, freePlan, sitePlans } from "@/data/pricing";

// The website, the app's checks and the database's own limits must say the same thing.

const row = (label: string) => {
  const found = compareRows.find(([name]) => name === label);
  if (!found) throw new Error(`No compare row called ${label}`);
  return found.slice(1);
};
const ORDER = ["free", "starter", "managed", "partner"] as const;

describe("plan rules", () => {
  it("climbs: each plan includes everything the one below it does", () => {
    const flags = ["email", "push", "sms", "customCard", "specials", "growthTools", "offerResults"] as const;
    for (let index = 1; index < ORDER.length; index++) {
      const lower = PLAN_RULES[ORDER[index - 1]!];
      const higher = PLAN_RULES[ORDER[index]!];
      for (const flag of flags) if (lower[flag]) expect(higher[flag], `${ORDER[index]} ${flag}`).toBe(true);
      expect(higher.tillPhones).toBeGreaterThan(lower.tillPhones);
      expect(higher.branches).toBeGreaterThanOrEqual(lower.branches);
      expect(higher.autoMessages).toBeGreaterThanOrEqual(lower.autoMessages);
    }
  });

  it("keeps texts off Free and Starter, and email on every plan", () => {
    expect(PLAN_RULES.free.sms).toBe(false);
    expect(PLAN_RULES.starter.sms).toBe(false);
    expect(PLAN_RULES.managed.sms).toBe(true);
    for (const tier of ORDER) expect(PLAN_RULES[tier].email).toBe(true);
  });

  it("matches the website's compare table", () => {
    expect(row("Till phones paired at once")).toEqual(ORDER.map((tier) => String(PLAN_RULES[tier].tillPhones)));
    expect(row("Guests")[0]).toBe(`Up to ${PLAN_RULES.free.guests}`);
    expect(row("SMS").map(Boolean)).toEqual(ORDER.map((tier) => PLAN_RULES[tier].sms));
    expect(row("Phone alerts").map(Boolean)).toEqual(ORDER.map((tier) => PLAN_RULES[tier].push));
    expect(row("Branches")).toEqual(["1", "1", "Up to 3", "Up to 5"]);
    expect(row("Specials")).toEqual(ORDER.map((tier) => PLAN_RULES[tier].specials));
    expect(row("Card says Powered by reTable")).toEqual(ORDER.map((tier) => PLAN_RULES[tier].poweredBy));
    expect(row("SMS").slice(2)).toEqual([
      `R0.45 each, ${PLAN_RULES.managed.freeSms} free a month`,
      `R0.45 each, ${PLAN_RULES.partner.freeSms} free a month`,
    ]);
    expect(PLAN_RULES.managed.freeSms).toBe(200);
    expect(PLAN_RULES.partner.freeSms).toBe(600);
    expect(freePlan.features).toContain(`Up to ${PLAN_RULES.free.guests} guests`);
    for (const plan of sitePlans) {
      expect(plan.features.join(" ")).not.toMatch(/free for|30 days free|trial/i);
    }
  });

  it("matches the database's own limits in 0052", () => {
    const sql = readFileSync(join(process.cwd(), "db/migrations/0052_plans_free_and_till_phones_dev.sql"), "utf8");
    for (const tier of ORDER) {
      const rules = PLAN_RULES[tier];
      expect(sql).toContain(
        `update plan_limit set max_locations = ${rules.branches}, max_auto_messages = ${rules.autoMessages}, max_till_devices = ${rules.tillPhones}, sms_allowed = ${rules.sms} where plan = '${tier}';`,
      );
    }
  });

  it("treats an unknown plan as Free and names the first plan with a feature", () => {
    expect(planRules("gold").name).toBe("Free");
    expect(planRules(null).name).toBe("Free");
    expect(firstPlanWith((rules) => rules.sms)).toBe("Growth");
    expect(firstPlanWith((rules) => rules.push)).toBe("Starter");
    expect(lockedMessage("Offers by text", (rules) => rules.sms)).toBe(
      "Offers by text come with Growth and up. Change your plan on the Billing page.",
    );
  });
});
