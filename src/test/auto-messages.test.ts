import { describe, expect, it } from "vitest";
import { AUTO_KINDS, autoMessageProblem, defaultAutoMessage, withAutoDefaults } from "@/lib/auto-messages";
import { liveTextSegments } from "@/lib/live-dispatch";

describe("automatic message settings", () => {
  it("starts with all three, switched off, in a fixed order", () => {
    const all = withAutoDefaults({});
    expect(all.map((item) => item.kind)).toEqual([...AUTO_KINDS]);
    expect(all.every((item) => !item.enabled && item.channel === "push")).toBe(true);
  });

  it("keeps saved choices over the defaults", () => {
    const saved = { ...defaultAutoMessage("birthday"), enabled: true, channel: "sms" as const };
    expect(withAutoDefaults({ birthday: saved })[1]).toEqual(saved);
  });

  it("refuses empty or too long wording and choices outside the lists", () => {
    const base = defaultAutoMessage("miss_you");
    expect(autoMessageProblem(base)).toBeNull();
    expect(autoMessageProblem({ ...base, body: "   " })).toMatch(/Write the message/);
    expect(autoMessageProblem({ ...base, body: "x".repeat(301) })).toMatch(/under 300/);
    expect(autoMessageProblem({ ...base, days: 7 })).toMatch(/how many days/);
    expect(autoMessageProblem({ ...base, remaining: 5 })).toMatch(/how many stamps/);
  });

  it("the default wording fits in one text with the name and STOP line, plain words and no dashes", () => {
    for (const kind of AUTO_KINDS) {
      const body = defaultAutoMessage(kind).body;
      expect(liveTextSegments(body, "Nonhlanhla")).toBe(1);
      expect(body).not.toMatch(new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`));
    }
  });
});
