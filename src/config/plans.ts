// Billing data (phase D21). Money in integer cents, ZAR. The server builds every charge
// from these numbers; the browser never sends an amount. Pro is managed by invoice, so it
// has no online monthly price. includedSmsCredit is not granted or shown yet: nothing adds
// a monthly credit, so the owner screen must not promise it until that is built.
// The prices on the public website live in src/data/pricing.ts and do not change these.
export interface PlanBilling {
  tier: 'starter' | 'managed' | 'partner';
  monthlyCents: number | null;
  includedSmsCredit: number;
  maxLocations: number;
}

export const planBilling: Record<string, PlanBilling> = {
  Starter: { tier: 'starter', monthlyCents: 39900, includedSmsCredit: 0, maxLocations: 1 },
  Growth: { tier: 'managed', monthlyCents: 120000, includedSmsCredit: 200, maxLocations: 3 },
  Pro: { tier: 'partner', monthlyCents: null, includedSmsCredit: 500, maxLocations: 10 },
};
