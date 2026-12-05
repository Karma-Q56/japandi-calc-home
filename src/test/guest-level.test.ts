import { describe, expect, it } from "vitest";
import { guestLevel } from "@/lib/guest-level";

const tiers = { regular: 3, vip: 8 };

describe("guest level on a live card", () => {
  it("New face until the Regular threshold, then Regular, then VIP", () => {
    expect(guestLevel(0, tiers)).toEqual({ tier: "new", visits: 0, nextTier: "regular", visitsToNext: 3 });
    expect(guestLevel(2, tiers)).toMatchObject({ tier: "new", visitsToNext: 1 });
    expect(guestLevel(3, tiers)).toEqual({ tier: "regular", visits: 3, nextTier: "vip", visitsToNext: 5 });
    expect(guestLevel(8, tiers)).toEqual({ tier: "vip", visits: 8, nextTier: null, visitsToNext: 0 });
    expect(guestLevel(20, tiers).tier).toBe("vip");
  });
});
