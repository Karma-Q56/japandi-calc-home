// What each plan includes, in one place. The server checks these on save and the screens use them
// to show what is locked. The database keeps its own copy of the numbers it enforces itself
// (branches, till phones, automatic messages, texts) in plan_limit (db/migrations/0052).
//
// The database's tier names: managed is Growth, partner is Done for you.

export type PlanTier = "free" | "starter" | "managed" | "partner" | "custom";

export interface PlanRules {
  name: string;
  /** Guests a restaurant can have before it is asked to upgrade. Null means no limit. */
  guests: number | null;
  /** Till phones paired at the same time. */
  tillPhones: number;
  branches: number;
  /** Automatic messages switched on at the same time. */
  autoMessages: number;
  /** Offers by email. Everyone can send these. */
  email: boolean;
  /** Offers as phone alerts (push). */
  push: boolean;
  /** Offers by text, from reTable's shared number. */
  sms: boolean;
  /** Free texts added each month. */
  freeSms: number;
  /** The owner designs their own card. Free uses the standard reTable card. */
  customCard: boolean;
  specials: boolean;
  /** Spin wheel, challenges, bring a friend, guest levels, bonus stamps, own guest lists, every group. */
  growthTools: boolean;
  /** Which offers brought guests back. */
  offerResults: boolean;
  /** "Powered by reTable" on the guest card. */
  poweredBy: boolean;
}

export const PLAN_RULES: Record<PlanTier, PlanRules> = {
  free: {
    name: "Free",
    guests: 50,
    tillPhones: 1,
    branches: 1,
    autoMessages: 0,
    email: true,
    push: false,
    sms: false,
    freeSms: 0,
    customCard: false,
    specials: false,
    growthTools: false,
    offerResults: false,
    poweredBy: true,
  },
  starter: {
    name: "Starter",
    guests: null,
    tillPhones: 2,
    branches: 1,
    autoMessages: 0,
    email: true,
    push: true,
    sms: false,
    freeSms: 0,
    customCard: true,
    specials: true,
    growthTools: false,
    offerResults: false,
    poweredBy: false,
  },
  managed: {
    name: "Growth",
    guests: null,
    tillPhones: 5,
    branches: 3,
    autoMessages: 3,
    email: true,
    push: true,
    sms: true,
    freeSms: 200,
    customCard: true,
    specials: true,
    growthTools: true,
    offerResults: true,
    poweredBy: false,
  },
  partner: {
    name: "Done for you",
    guests: null,
    tillPhones: 10,
    branches: 5,
    autoMessages: 10,
    email: true,
    push: true,
    sms: true,
    freeSms: 600,
    customCard: true,
    specials: true,
    growthTools: true,
    offerResults: true,
    poweredBy: false,
  },
  custom: {
    name: "Custom",
    guests: null,
    tillPhones: 10,
    branches: 5,
    autoMessages: 10,
    email: true,
    push: true,
    sms: true,
    freeSms: 0,
    customCard: true,
    specials: true,
    growthTools: true,
    offerResults: true,
    poweredBy: false,
  },
};

const TIERS = Object.keys(PLAN_RULES) as PlanTier[];

/** The rules for a plan name from the database. Anything unknown gets the Free rules. */
export function planRules(plan: string | null | undefined): PlanRules {
  return TIERS.includes(plan as PlanTier) ? PLAN_RULES[plan as PlanTier] : PLAN_RULES.free;
}

/** The cheapest plan that includes something, for "comes with ..." wording. */
export function firstPlanWith(test: (rules: PlanRules) => boolean): string {
  const tier = (["free", "starter", "managed", "partner"] as const).find((name) => test(PLAN_RULES[name]));
  return tier ? PLAN_RULES[tier].name : "Done for you";
}

/** "Texts come with Growth and up. Change your plan on the Billing page." */
export function lockedMessage(feature: string, test: (rules: PlanRules) => boolean): string {
  const first = firstPlanWith(test);
  const ladder = first === "Done for you" ? "Done for you" : `${first} and up`;
  return `${feature} come with ${ladder}. Change your plan on the Billing page.`;
}
