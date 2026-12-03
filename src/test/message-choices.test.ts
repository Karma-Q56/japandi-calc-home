import { beforeEach, describe, expect, it } from "vitest";
import { demoRepo } from "@/data/repo";
import { api } from "@/api";
import { eligibleMemberships, eligiblePushMemberships } from "@/domain/campaigns";
import { messageAllowed, withChoice } from "@/config/message-topics";

beforeEach(() => {
  demoRepo.reset();
});

describe("message choices", () => {
  it("is on for everything until the guest says no", () => {
    expect(messageAllowed(undefined, "specials", "sms")).toBe(true);
    const off = withChoice(undefined, "specials", "sms", false);
    expect(messageAllowed(off, "specials", "sms")).toBe(false);
    expect(messageAllowed(off, "specials", "email")).toBe(true);
    expect(messageAllowed(off, "news", "sms")).toBe(true);
    expect(withChoice(off, "specials", "sms", true)).toEqual({});
  });

  it("treats a campaign without a kind as an offer", () => {
    const off = withChoice(undefined, "promotions", "push", false);
    expect(messageAllowed(off, undefined, "push")).toBe(false);
  });

  it("leaves a guest out of one kind on one channel only (demo)", () => {
    const state = demoRepo.read();
    const membership = state.memberships.find((item) => item.marketingSms)!;
    const restaurantId = membership.restaurantId;
    const reached = (topic: "specials" | "news") =>
      eligibleMemberships(demoRepo.read(), restaurantId, { type: "everyone", topic }).some(
        (item) => item.id === membership.id,
      );
    expect(reached("specials")).toBe(true);
    const saved = api.member.setMessageChoice(membership.id, "specials", "sms", false);
    expect(saved.ok).toBe(true);
    expect(reached("specials")).toBe(false);
    expect(reached("news")).toBe(true);
    expect(
      api.audience.count(restaurantId, { type: "everyone", topic: "specials" }) <
        api.audience.count(restaurantId, { type: "everyone", topic: "news" }),
    ).toBe(true);
    api.member.setMessageChoice(membership.id, "specials", "sms", true);
    expect(reached("specials")).toBe(true);
  });

  it("applies push choices to push guests", () => {
    const state = demoRepo.read();
    const membership = state.memberships[0]!;
    demoRepo.update((current) => ({
      ...current,
      memberships: current.memberships.map((item) =>
        item.id === membership.id ? { ...item, marketingPush: true } : item,
      ),
    }));
    const reached = () =>
      eligiblePushMemberships(demoRepo.read(), membership.restaurantId, {
        type: "everyone",
        topic: "challenges",
      }).some((item) => item.id === membership.id);
    const before = reached();
    api.member.setMessageChoice(membership.id, "challenges", "push", false);
    expect(reached()).toBe(false);
    api.member.setMessageChoice(membership.id, "challenges", "push", true);
    expect(reached()).toBe(before);
  });
});
