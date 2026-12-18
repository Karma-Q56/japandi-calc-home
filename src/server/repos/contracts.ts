// Async repository contract for the Neon slices (C/D/E).
// Demo implementation must conform; Postgres implementation must pass the same tests.
// Money = integer cents, times = ISO timestamptz strings. No auth/OTP sending here.

export interface PublicMenuItem {
  id: string;
  sectionId: string | null;
  sectionName: string | null;
  name: string;
  description: string | null;
  priceCents: number | null;
  available: boolean;
  sortOrder: number;
}

export interface PublicSpecial {
  id: string;
  title: string;
  body: string | null;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  kind: "public" | "members" | "targeted";
  code?: string | null;
  minTier?: string | null;
}

export interface SpecialOfferView {
  id: string;
  title: string;
  body: string | null;
  kind: "public" | "members" | "targeted";
  code: string | null;
  minTier: string | null;
  redeemed: boolean;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface PublicPage {
  id: string;
  slug: string;
  name: string;
  suburb: string | null;
  address?: string | null;
  aboutText?: string | null;
  theme: Record<string, JsonValue>;
  hours: Record<string, JsonValue>;
  stampsRequired: number;
  rewardDescription: string;
  visitWindowMinutes: number;
  welcomeStamp: boolean;
  welcomeStamps: number;
  pageTemplate: string;
  menu: PublicMenuItem[];
  specials: PublicSpecial[];
  /** Active branches, main first. Empty for a single-site venue with no branch rows. */
  branches: Array<{ id: string; name: string; suburb: string | null; isMain: boolean }>;
}

export interface LeadInput {
  kind?: string | undefined;
  restaurantName: string;
  contactName: string;
  phone: string;
  email?: string | undefined;
  role?: string | undefined;
  venueType?: string | undefined;
  suburb?: string | undefined;
  quietTime?: string | undefined;
  weeklyGuests?: string | undefined;
  planInterest?: string | undefined;
  consent: boolean;
  consentVersion?: string | undefined;
  calculator?: Record<string, unknown> | undefined;
  notes?: string | undefined;
  website?: string | undefined; // honeypot, must be empty
  ipHash?: string | undefined;
}

export interface JoinInput {
  slug: string;
  name: string;
  phone: string; // any SA format; normalised with the shared normaliser
  marketingSms: boolean;
  source: string;
  // Demo OTP seam: verified in demo, NOT real auth. Live keeps the same seam.
  otpVerified?: boolean;
}

/** A signed-in guest adding a card. The customer id always comes from their session. */
export interface JoinCardInput {
  slug: string;
  customerId: string;
  marketingSms: boolean;
  source: string;
}

export interface JoinResult {
  customerId: string;
  membershipId: string;
  alreadyMember: boolean;
}

export interface CardView {
  restaurant: {
    id: string;
    slug: string;
    name: string;
    stampsRequired: number;
    rewardDescription: string;
    rewardKind?: "free_item" | "percent_off" | "amount_off";
    rewardPercentOff?: number | null;
    rewardAmountOffCents?: number | null;
    rewardValidDays?: number | null;
  };
  customer: { id: string; name: string; qrToken: string; hasBirthday?: boolean };
  /** The guest's level, on plans that include levels (live only; db/migrations/0047). */
  level?: GuestLevel | null;
  /** True on the Free plan: the card shows "Powered by reTable". */
  poweredBy?: boolean;
  membership: {
    id: string;
    stampsCurrent: number;
    stampsTotal: number;
    lastVisitAt: string | null;
    marketingSms: string | boolean;
  };
  stamps: { id: string; createdAt: string; status: string }[];
  rewards: {
    id: string;
    description: string;
    status: string;
    kind?: "free_item" | "percent_off" | "amount_off";
    percentOff?: number | null;
    amountOffCents?: number | null;
    expiresAt?: string | null;
  }[];
  consents: { id: string; purpose: string; action: string; wordingVersion: string; wordingText: string }[];
}

export type StampOutcome =
  | { result: "stamped"; stampId: string; stampsCurrent: number; rewardId: string | null }
  | { result: "too_soon"; stampsCurrent: number; nextAllowedAt?: string }
  | { result: "not_a_member" }
  | { result: "duplicate_retry"; stampId: string; stampsCurrent: number }
  | { result: "reward"; stampId: string; stampsCurrent: number; rewardId: string }
  | { result: "undo"; undoneStampId: string; stampsCurrent: number };

export interface PatronRepos {
  getPublicPage(slug: string): Promise<PublicPage | null>;
  submitLead(input: LeadInput): Promise<{ id: string; reference?: string }>;
  joinGuest(input: JoinInput): Promise<JoinResult>;
  joinCard(input: JoinCardInput): Promise<JoinResult>;
  getCard(slug: string, customerId: string): Promise<CardView | null>;
  listCards(customerId: string): Promise<{ membershipId: string; restaurantSlug: string }[]>;
  recordStamp(input: {
    restaurantId: string;
    membershipId: string;
    staffId: string;
    key: string;
    pin: string;
  }): Promise<StampOutcome>;
  /** Public, members and targeted offers a membership may see. */
  getSpecialOffers(membershipId: string): Promise<SpecialOfferView[]>;
  /** Redeem a typed/scanned special code at the till. */
  redeemSpecial(input: {
    restaurantId: string;
    membershipId: string;
    code: string;
    actorId: string;
  }): Promise<{ ok: true; title: string; code: string } | { ok: false; message: string }>;
}
import type { GuestLevel } from "@/lib/guest-level";
