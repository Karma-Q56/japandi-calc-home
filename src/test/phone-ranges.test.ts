import { describe, expect, it } from "vitest";
import { isValidSAMobile } from "@/lib/phone";

describe("South African mobile numbers", () => {
  it("accepts every mobile range, including the newer 06 numbers", () => {
    for (const number of [
      "0680966946",
      "0601234567",
      "0611234567",
      "0631234567",
      "0651234567",
      "0691234567",
    ]) {
      expect(isValidSAMobile(number)).toBe(true);
    }
    for (const number of [
      "0711234567",
      "0721234567",
      "0751234567",
      "0791234567",
      "0811234567",
      "0841234567",
    ]) {
      expect(isValidSAMobile(number)).toBe(true);
    }
    expect(isValidSAMobile("+27 68 096 6946")).toBe(true);
    expect(isValidSAMobile("0027680966946")).toBe(true);
  });

  it("refuses landlines, toll free, share call and internet numbers", () => {
    for (const number of [
      "0111234567",
      "0211234567",
      "0801234567",
      "0861234567",
      "0871234567",
      "0851234567",
    ]) {
      expect(isValidSAMobile(number)).toBe(false);
    }
  });

  it("refuses numbers that are too short or too long", () => {
    expect(isValidSAMobile("068096694")).toBe(false);
    expect(isValidSAMobile("06809669466")).toBe(false);
  });
});
