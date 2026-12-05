import type { TierName } from "@/data/types";

// A guest's level on a live card: visits in the last 90 days against the restaurant's two
// thresholds (Regular and VIP). The same rule as the demo (src/domain/loyalty.ts tierState).

export interface GuestLevel {
  tier: TierName;
  visits: number;
  nextTier: TierName | null;
  visitsToNext: number;
}

export function guestLevel(visits: number, tiers: { regular: number; vip: number }): GuestLevel {
  const tier: TierName = visits >= tiers.vip ? "vip" : visits >= tiers.regular ? "regular" : "new";
  const nextTier: TierName | null = tier === "new" ? "regular" : tier === "regular" ? "vip" : null;
  const threshold = nextTier === "regular" ? tiers.regular : nextTier === "vip" ? tiers.vip : 0;
  return { tier, visits, nextTier, visitsToNext: nextTier ? Math.max(0, threshold - visits) : 0 };
}
