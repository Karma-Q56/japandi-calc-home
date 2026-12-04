import { describe, expect, it } from "vitest";
import { planBilling } from "@/config/plans";
import { sitePlans } from "@/data/pricing";
import { planLabel } from "@/lib/live-ops-restaurants";

describe("the app's plans match the website", () => {
  it("has the same names", () => {
    expect(Object.keys(planBilling).sort()).toEqual(sitePlans.map((plan) => plan.name).sort());
    expect(planLabel("partner")).toBe("Done for you");
  });

  for (const site of sitePlans) {
    it(`${site.name}: price, free SMS and branches`, () => {
      const app = planBilling[site.name]!;
      if (site.name === "Done for you") expect(app.monthlyCents).toBeNull();
      else expect(app.monthlyCents).toBe(site.price * 100);
      const freeSms = site.features.join(" ").match(/(\d+) free SMS every month/);
      expect(app.includedSmsCredit).toBe(freeSms ? Number(freeSms[1]) : 0);
      const branches = site.features.join(" ").match(/Up to (\d+) branches/);
      expect(app.maxLocations).toBe(branches ? Number(branches[1]) : 1);
    });
  }
});
