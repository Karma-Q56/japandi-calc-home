// Billing data (phase D21, matched to the website on 4 December 2026). Money in integer cents, ZAR.
// The server builds every charge from these numbers; the browser never sends an amount.
// Done for you is invoiced, so it has no online monthly price. includedSmsCredit is the number of
// free texts added as credit each month (db/migrations/0047). The website's prices live in
// src/data/pricing.ts; a test checks the two agree.
export interface PlanBilling {
  tier: 'starter' | 'managed' | 'partner';
  monthlyCents: number | null;
  includedSmsCredit: number;
  maxLocations: number;
}

export const planBilling: Record<string, PlanBilling> = {
  Starter: { tier: 'starter', monthlyCents: 39900, includedSmsCredit: 0, maxLocations: 1 },
  Growth: { tier: 'managed', monthlyCents: 74900, includedSmsCredit: 200, maxLocations: 3 },
  'Done for you': { tier: 'partner', monthlyCents: null, includedSmsCredit: 600, maxLocations: 5 },
};
