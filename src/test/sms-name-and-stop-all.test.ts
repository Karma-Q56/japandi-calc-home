import { describe, expect, it } from "vitest";
import {
  SMS_NAME_MAX,
  guestMessage,
  isStopAllReply,
  isStopReply,
  liveTextSegments,
  smsName,
  stopAllConfirmation,
  stopConfirmation,
} from "@/lib/live-dispatch";
import { countSegments } from "@/lib/segments";

describe("restaurant name at the start of every text", () => {
  it("starts the text with the name, fills in the guest and adds the STOP line", () => {
    expect(guestMessage("Hi {first_name}, 2 for 1 tonight.", "Thabo Mokoena", "Mama's Kitchen")).toBe(
      "Mama's Kitchen: Hi Thabo, 2 for 1 tonight.\nReply STOP to opt out.",
    );
  });

  it("does not repeat the name when the owner already started with it", () => {
    expect(guestMessage("Mama's Kitchen here! Free dessert.", "Thabo", "Mama's Kitchen")).toBe(
      "Mama's Kitchen here! Free dessert.\nReply STOP to opt out.",
    );
  });

  it("leaves the name off when there is none", () => {
    expect(guestMessage("Hi {first_name}", null, null)).toBe("Hi friend\nReply STOP to opt out.");
  });

  it("keeps the name to plain characters so the text does not cost more", () => {
    expect(smsName("Mama’s Kitchen")).toBe("Mama's Kitchen");
    expect(smsName("Sushi 🍣 Bar")).toBe("Sushi Bar");
    const text = guestMessage("Hi {first_name}", "Lindi", "Café ’n Grill 🍔");
    expect(countSegments(text)).toBe(1);
  });

  it("cuts long names", () => {
    expect(smsName("The Very Long Restaurant Name of Johannesburg").length).toBeLessThanOrEqual(SMS_NAME_MAX);
  });

  it("estimates parts with the longest name, so the credit held is never too small", () => {
    const body = "x".repeat(120);
    const longest = guestMessage(body, "Nonhlanhla", "Z".repeat(40));
    expect(liveTextSegments(body, "Nonhlanhla")).toBeGreaterThanOrEqual(countSegments(longest));
    expect(liveTextSegments("Hi {first_name}", "Nonhlanhla")).toBe(1);
  });
});

describe("STOP ALL", () => {
  it("recognises STOP ALL however it is typed, and still counts it as a STOP", () => {
    for (const reply of ["STOP ALL", "stop all", "Stop All.", "stopall", " STOP  ALL! "]) {
      expect(isStopAllReply(reply)).toBe(true);
      expect(isStopReply(reply)).toBe(true);
    }
    for (const reply of ["STOP", "stop please", "all"]) expect(isStopAllReply(reply)).toBe(false);
  });

  it("tells the guest about STOP ALL after a single STOP, and confirms STOP ALL plainly", () => {
    expect(stopConfirmation("Mama's Kitchen")).toContain("Reply STOP ALL to stop texts from every restaurant.");
    expect(stopAllConfirmation()).toContain("every restaurant");
    expect(stopAllConfirmation()).not.toContain("Reply STOP");
  });
});
