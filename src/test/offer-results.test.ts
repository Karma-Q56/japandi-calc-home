import { describe, expect, it } from "vitest";
import { cameBackLine, offerResult } from "@/lib/offer-results";

const base = {
  key: "c1",
  name: "Burger Tuesday",
  automatic: false,
  sends: 1,
  lastSentAt: "2026-11-02T08:00:00.000Z",
  costCents: 1800,
  reached: 40,
  cameBack: 9,
  codeUsed: 4,
  campaignId: "c1",
};
const LATER = Date.parse("2026-11-20T08:00:00.000Z");

describe("offer results", () => {
  it("works out the share that came back and the cost per guest back", () => {
    const result = offerResult(base, LATER);
    expect(result).toMatchObject({ cameBackPercent: 23, costPerReturnCents: 200, stillCounting: false });
    expect(cameBackLine(result)).toBe("9 of 40 (23%)");
  });

  it("says None yet and no cost per guest when nobody was reached or came back, and push is free", () => {
    expect(cameBackLine(offerResult({ ...base, reached: 0, cameBack: 0 }, LATER))).toBe("None yet");
    expect(offerResult({ ...base, cameBack: 0 }, LATER).costPerReturnCents).toBeNull();
    expect(offerResult({ ...base, costCents: 0 }, LATER).costPerReturnCents).toBeNull();
  });

  it("is still counting for 7 days after the last send", () => {
    expect(offerResult(base, Date.parse("2026-11-05T08:00:00.000Z")).stillCounting).toBe(true);
    expect(offerResult(base, Date.parse("2026-11-09T09:00:00.000Z")).stillCounting).toBe(false);
  });
});
