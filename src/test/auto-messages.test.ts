import { describe, expect, it } from "vitest";
import {
  AUTO_KINDS,
  AUTO_PRESETS,
  DAY_CHOICES,
  TRIGGERS,
  autoMessageProblem,
  blankAutoMessage,
  runningLine,
  withKind,
} from "@/lib/auto-messages";
import { liveTextSegments } from "@/lib/live-dispatch";

const DASHES = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);

describe("automatic message settings", () => {
  it("has a ready-made starting point and plain trigger words for every kind", () => {
    expect(AUTO_PRESETS.map((preset) => preset.kind).sort()).toEqual([...AUTO_KINDS].sort());
    for (const preset of AUTO_PRESETS) {
      expect(autoMessageProblem(preset)).toBeNull();
      expect(preset.enabled).toBe(false);
      expect(TRIGGERS[preset.kind].when(preset)).not.toMatch(DASHES);
    }
  });

  it("the ready-made wording fits in one text with the name and STOP line, with no dashes", () => {
    for (const preset of AUTO_PRESETS) {
      expect(liveTextSegments(preset.body, "Nonhlanhla")).toBe(1);
      expect(preset.body).not.toMatch(DASHES);
    }
  });

  it("from scratch needs a name and wording before it can be saved", () => {
    const blank = blankAutoMessage();
    expect(autoMessageProblem(blank)).toMatch(/name/);
    expect(autoMessageProblem({ ...blank, name: "Rainy day" })).toMatch(/Write the message/);
    expect(autoMessageProblem({ ...blank, name: "Rainy day", body: "Hi {first_name}, soup is on us today." })).toBeNull();
  });

  it("refuses too long wording and choices outside each trigger's lists", () => {
    const base = AUTO_PRESETS[0]!;
    expect(autoMessageProblem({ ...base, body: "x".repeat(301) })).toMatch(/under 300/);
    expect(autoMessageProblem({ ...base, name: "x".repeat(61) })).toMatch(/under 60/);
    expect(autoMessageProblem({ ...base, days: 7 })).toMatch(/how many days/);
    expect(autoMessageProblem({ ...base, remaining: 5 })).toMatch(/how many stamps/);
  });

  it("changing the trigger keeps the days inside that trigger's choices", () => {
    const missYou = AUTO_PRESETS[0]!;
    const welcome = withKind(missYou, "welcome");
    expect(DAY_CHOICES.welcome).toContain(welcome.days);
    expect(withKind({ ...missYou, days: 14 }, "welcome").days).toBe(14);
    expect(withKind(missYou, "birthday").days).toBe(missYou.days);
  });

  it("says how many are running on the plan", () => {
    expect(runningLine(2, 3)).toBe("2 of 3 running on your plan.");
    expect(runningLine(0, 0)).toMatch(/Growth and Done for you/);
  });
});
